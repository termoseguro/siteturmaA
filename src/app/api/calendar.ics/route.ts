import type { NextRequest } from "next/server";
import { z } from "zod";

import { buildIcs } from "@/lib/calendar/ics";
import { APP_TIMEZONE, publicEnv } from "@/lib/env";
import { createServiceClient } from "@/lib/supabase/service";

/**
 * Feed iCalendar pessoal: /api/calendar.ics?token=<profiles.calendar_token>
 *
 * Rota pública (apps de calendário não mandam cookies), então autentica pelo token
 * e usa o cliente de serviço. Só devolve eventos do semestre ativo que valem para a
 * turma toda ou para o grupo prático do dono do token. Nenhum dado pessoal sai daqui.
 * Token inválido ou revogado responde 404, sem dizer o motivo.
 */
export async function GET(request: NextRequest) {
  const token = z.uuid().safeParse(request.nextUrl.searchParams.get("token"));
  if (!token.success) return notFound();

  const db = createServiceClient();
  const { data: owner } = await db
    .from("profiles")
    .select("id")
    .eq("calendar_token", token.data)
    .eq("status", "approved")
    .maybeSingle();
  if (!owner) return notFound();

  const { data: semester } = await db.from("semesters").select("id, label").eq("is_active", true).maybeSingle();

  let events: Parameters<typeof buildIcs>[0]["events"] = [];
  if (semester) {
    const [{ data: member }, { data: groups }] = await Promise.all([
      db
        .from("semester_members")
        .select("practical_group_id")
        .eq("semester_id", semester.id)
        .eq("student_id", owner.id)
        .maybeSingle(),
      db.from("practical_groups").select("id, name").eq("semester_id", semester.id),
    ]);
    const groupId = member?.practical_group_id ?? null;
    const groupNames = new Map((groups ?? []).map((g) => [g.id, g.name]));

    let query = db
      .from("calendar_events")
      .select(
        "id, kind, title, description, location, starts_at, ends_at, all_day, ics_sequence, canceled_at, created_at, updated_at, practical_group_id",
      )
      .eq("semester_id", semester.id)
      .order("starts_at");
    query = groupId
      ? query.or(`practical_group_id.is.null,practical_group_id.eq.${groupId}`)
      : query.is("practical_group_id", null);

    const { data, error } = await query;
    if (error) return new Response("Calendário indisponível no momento.", { status: 503 });
    events = (data ?? []).map((e) => ({
      ...e,
      groupName: e.practical_group_id ? (groupNames.get(e.practical_group_id) ?? null) : null,
    }));
  }

  const appUrl = new URL(publicEnv.NEXT_PUBLIC_APP_URL);
  const body = buildIcs({
    name: `${publicEnv.NEXT_PUBLIC_APP_NAME} — Agenda`,
    description: semester ? `Provas, entregas e feriados do ${semester.label}` : "Agenda da turma",
    timeZone: APP_TIMEZONE,
    uidDomain: appUrl.hostname,
    eventUrl: new URL("/", appUrl).toString(),
    events,
  });

  return new Response(body, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'inline; filename="agenda-da-turma.ics"',
      // Cache curto e só no cliente: a URL carrega um token pessoal.
      "Cache-Control": "private, max-age=300",
      "X-Robots-Tag": "noindex, nofollow",
      "Referrer-Policy": "no-referrer",
    },
  });
}

function notFound() {
  return new Response("Calendário não encontrado.", {
    status: 404,
    headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" },
  });
}
