import "server-only";

import { publicEnv } from "@/lib/env";
import { teacherName } from "@/lib/teachers";
import type { Database, TablesInsert } from "@/types/database";
import type { SupabaseClient } from "@supabase/supabase-js";

type Client = SupabaseClient<Database>;

export type FanoutAnnouncement = {
  id: string;
  semester_id: string;
  title: string;
  body_md: string;
  audience: Database["public"]["Enums"]["announcement_audience"];
  is_official: boolean;
  is_urgent: boolean;
  /** Recado de professor: "Profa. Ana, Anatomia" (entra no cabeçalho da mensagem). */
  byline?: string | null;
};

export type WhatsAppTarget = {
  zapiGroupId: string;
  name: string;
  /** Nome do grupo prático (null = grupo geral da turma). */
  practicalGroup: string | null;
};

export type FanoutResult = {
  queued: number;
  alreadyQueued: number;
  /** Grupos práticos escolhidos que não têm grupo de WhatsApp cadastrado. */
  missingGroups: string[];
  noTargets: boolean;
};

/** Passou disso, a mensagem leva um trecho e o link para ler o resto no portal. */
const MAX_BODY_CHARS = 1200;

/**
 * Destinos de WhatsApp para um aviso (seção 6 do plano: o bot fala em grupos, nunca DM):
 * turma toda → grupo(s) geral(is) do semestre; grupos práticos → subgrupo de cada um.
 */
export async function resolveWhatsAppTargets(
  supabase: Client,
  semesterId: string,
  audience: FanoutAnnouncement["audience"],
  groupIds: string[],
): Promise<{ targets: WhatsAppTarget[]; missingGroups: string[] }> {
  const { data: waGroups } = await supabase
    .from("whatsapp_groups")
    .select("zapi_group_id, name, kind, practical_group_id, practical_groups(name)")
    .eq("semester_id", semesterId)
    .eq("is_active", true);

  const rows = waGroups ?? [];
  if (audience === "all") {
    const targets = rows
      .filter((g) => g.kind === "general")
      .map((g) => ({ zapiGroupId: g.zapi_group_id, name: g.name, practicalGroup: null }));
    return { targets, missingGroups: [] };
  }

  const targets: WhatsAppTarget[] = [];
  const covered = new Set<string>();
  for (const g of rows) {
    if (g.kind === "practical" && g.practical_group_id && groupIds.includes(g.practical_group_id)) {
      targets.push({ zapiGroupId: g.zapi_group_id, name: g.name, practicalGroup: g.practical_groups?.name ?? null });
      covered.add(g.practical_group_id);
    }
  }
  const uncovered = groupIds.filter((id) => !covered.has(id));
  let missingGroups: string[] = [];
  if (uncovered.length) {
    const { data: names } = await supabase.from("practical_groups").select("name").in("id", uncovered);
    missingGroups = (names ?? []).map((n) => n.name);
  }
  return { targets, missingGroups };
}

/**
 * Texto do aviso para o grupo. Cada destino recebe o contexto do próprio grupo
 * no cabeçalho, para não sair a mesma mensagem idêntica em vários lugares (anti-banimento).
 * Formatação do WhatsApp: *negrito*, _itálico_.
 */
export function whatsappText(a: FanoutAnnouncement, target: WhatsAppTarget, url: string): string {
  const kind = a.byline
    ? `${a.is_urgent ? "Recado urgente" : "Recado"} de ${a.byline}`
    : a.is_urgent
      ? "Aviso urgente"
      : a.is_official
        ? "Aviso oficial"
        : "Aviso";
  const forWhom = a.byline ? "" : target.practicalGroup ? ` para o ${target.practicalGroup}` : " para a turma";
  const body = a.body_md.trim();
  const excerpt =
    body.length > MAX_BODY_CHARS ? `${body.slice(0, MAX_BODY_CHARS).replace(/\s+\S*$/, "")}…` : body;
  return [`_${kind}${forWhom}_`, `*${a.title.trim()}*`, "", excerpt, "", `Ler no portal: ${url}`].join("\n");
}

/**
 * Enfileira o aviso na whatsapp_outbox (NÃO envia: quem drena a fila é o módulo do bot,
 * respeitando intervalo, tetos por hora/dia e janela de silêncio).
 *
 * Idempotência: announcement_deliveries tem unique (announcement_id, channel, target).
 * Só vai para a fila o destino cuja entrega acabou de ser criada; republicar ou
 * salvar de novo não manda a mensagem outra vez.
 */
export async function queueAnnouncementWhatsApp(
  supabase: Client,
  a: FanoutAnnouncement,
  groupIds: string[],
  semesterCode: string,
): Promise<FanoutResult> {
  const { targets, missingGroups } = await resolveWhatsAppTargets(supabase, a.semester_id, a.audience, groupIds);
  if (targets.length === 0) return { queued: 0, alreadyQueued: 0, missingGroups, noTargets: true };

  const deliveries: TablesInsert<"announcement_deliveries">[] = targets.map((t) => ({
    announcement_id: a.id,
    channel: "whatsapp",
    target: t.zapiGroupId,
    status: "pending",
  }));
  const { data: created, error } = await supabase
    .from("announcement_deliveries")
    .upsert(deliveries, { onConflict: "announcement_id,channel,target", ignoreDuplicates: true })
    .select("target");
  if (error) throw new Error(`Falha ao registrar entregas: ${error.message}`);

  const fresh = new Set((created ?? []).map((d) => d.target));
  const url = `${publicEnv.NEXT_PUBLIC_APP_URL.replace(/\/$/, "")}/${semesterCode}/avisos/${a.id}`;
  const outbox: TablesInsert<"whatsapp_outbox">[] = targets
    .filter((t) => fresh.has(t.zapiGroupId))
    .map((t) => ({
      to_id: t.zapiGroupId,
      kind: "text",
      // Corpo do send-text da Z-API. O drenador acrescenta delayMessage/typing.
      payload: { phone: t.zapiGroupId, message: whatsappText(a, t, url) },
      // 1 é reservado para respostas a quem escreveu; urgente fura a fila da rotina.
      priority: a.is_urgent ? 3 : 5,
      is_reply: false,
      source: `announcement:${a.id}`,
      status: "pending",
    }));

  if (outbox.length) {
    const { error: queueError } = await supabase.from("whatsapp_outbox").insert(outbox);
    if (queueError) {
      // Desfaz o registro para dar para tentar de novo sem achar que já foi.
      await supabase
        .from("announcement_deliveries")
        .delete()
        .eq("announcement_id", a.id)
        .eq("channel", "whatsapp")
        .in("target", [...fresh]);
      throw new Error(`Falha ao enfileirar no WhatsApp: ${queueError.message}`);
    }
  }

  return {
    queued: outbox.length,
    alreadyQueued: targets.length - outbox.length,
    missingGroups,
    noTargets: false,
  };
}

/** Só recados publicados nas últimas 48 h vão para o grupo (o que é velho fica só no portal). */
const TEACHER_NOTE_WINDOW_MS = 48 * 3600_000;

/**
 * Recados de professor publicados que ainda não foram para o WhatsApp entram na fila.
 * Roda no cron do robô (cliente de serviço), porque o professor não tem acesso à fila.
 * A idempotência é a mesma dos avisos: announcement_deliveries com unique por destino.
 */
export async function queueTeacherNotes(supabase: Client): Promise<number> {
  const since = new Date(Date.now() - TEACHER_NOTE_WINDOW_MS).toISOString();
  const { data, error } = await supabase
    .from("announcements")
    .select(
      "id, semester_id, title, body_md, audience, is_official, is_urgent, semesters(code), subjects(name), author:profiles!announcements_created_by_fkey(full_name, display_name, teachers(title)), announcement_deliveries(id)",
    )
    .eq("status", "published")
    .eq("send_whatsapp", true)
    .not("subject_id", "is", null)
    .gte("published_at", since)
    .limit(20);
  if (error) throw new Error(`Falha ao ler recados de professores: ${error.message}`);

  let queued = 0;
  for (const a of data ?? []) {
    if (a.announcement_deliveries.length || !a.semesters || !a.author) continue;
    const name = teacherName({ ...a.author, title: a.author.teachers?.title });
    const byline = a.subjects?.name ? `${name}, ${a.subjects.name}` : name;
    const r = await queueAnnouncementWhatsApp(supabase, { ...a, byline }, [], a.semesters.code);
    queued += r.queued;
  }
  return queued;
}
