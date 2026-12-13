import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ExternalLink } from "lucide-react";

import { BackLink } from "@/components/announcements/back-link";
import { AgendaManager, type AdminItem } from "@/components/meetings/admin/agenda-manager";
import { MeetingControls } from "@/components/meetings/admin/meeting-controls";
import { MinutesEditor } from "@/components/meetings/admin/minutes-editor";
import { Badge } from "@/components/ui/badge";
import { zonedParts } from "@/lib/calendar/dates";
import { APP_TIMEZONE } from "@/lib/env";
import { acceptsSuggestions, formatMeetingWhen, MEETING_KIND_LABEL, MEETING_STATUS_LABEL } from "@/lib/meetings";
import { listSemesters } from "@/lib/semesters";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Reunião" };

export default async function AdminReuniaoPage({ params, searchParams }: PageProps<"/admin/reunioes/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();

  const [{ data: meeting }, { data: minutes }, { data: items }, semesters] = await Promise.all([
    supabase
      .from("meetings")
      .select("id, semester_id, kind, title, description, location, starts_at, status, suggestions_open, calendar_event_id")
      .eq("id", id)
      .maybeSingle(),
    supabase.from("meeting_minutes").select("body, attendees_count, file_name, file_path, published_at").eq("meeting_id", id).maybeSingle(),
    supabase
      .from("meeting_agenda_items")
      .select(
        "id, title, description, status, origin, support_count, sort_order, outcome, staff_note, created_at, author:profiles!meeting_agenda_items_proposed_by_fkey(full_name)",
      )
      .eq("meeting_id", id)
      .order("sort_order")
      .order("created_at"),
    listSemesters(),
  ]);
  if (!meeting) notFound();

  const local = zonedParts(meeting.starts_at, APP_TIMEZONE);
  const rows: AdminItem[] = (items ?? []).map((i) => ({
    id: i.id,
    title: i.title,
    description: i.description,
    status: i.status,
    origin: i.origin,
    author: i.author?.full_name ?? null,
    support_count: i.support_count,
    staff_note: i.staff_note,
  }));
  const agenda = (items ?? []).filter((i) => i.status === "pauta");
  const code = semesters.find((s) => s.id === meeting.semester_id)?.code;
  const showMinutesFirst = meeting.status === "realizada" || new Date(meeting.starts_at) < new Date();

  const minutesEditor = (
    <section className="surface squircle rounded-2xl p-5">
      <MinutesEditor
        meetingId={meeting.id}
        minutes={minutes}
        items={agenda.map((i) => ({ id: i.id, title: i.title, outcome: i.outcome }))}
      />
    </section>
  );

  return (
    <div className="flex flex-col gap-6">
      <BackLink href="/admin/reunioes" label="Reuniões" />
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="secondary">{MEETING_KIND_LABEL[meeting.kind]}</Badge>
          <Badge variant={meeting.status === "cancelada" ? "danger" : meeting.status === "realizada" ? "success" : "muted"}>
            {MEETING_STATUS_LABEL[meeting.status]}
          </Badge>
          {acceptsSuggestions(meeting) ? <Badge variant="highlight">Aceitando sugestões</Badge> : null}
        </div>
        <h1 className="text-2xl font-bold tracking-[-0.02em] text-balance">{meeting.title}</h1>
        <p className="text-muted-foreground text-sm first-letter:uppercase">
          {formatMeetingWhen(meeting.starts_at)}
          {meeting.location ? ` · ${meeting.location}` : ""}
        </p>
        {code ? (
          <Link
            href={`/${code}/reunioes/${meeting.id}`}
            className="text-primary inline-flex w-fit items-center gap-1 text-sm font-semibold underline-offset-4 hover:underline"
          >
            Ver como a turma vê <ExternalLink className="size-3.5" aria-hidden />
          </Link>
        ) : null}
      </header>

      {sp.nova ? (
        <p role="status" className="bg-success/12 text-success rounded-xl px-3.5 py-3 text-sm font-medium">
          Reunião criada. Agora adicione os itens da pauta; a turma já pode ver e sugerir.
        </p>
      ) : null}

      <MeetingControls
        status={meeting.status}
        meeting={{
          id: meeting.id,
          kind: meeting.kind,
          title: meeting.title,
          description: meeting.description,
          location: meeting.location,
          date: local.ymd,
          time: local.hm,
          suggestions_open: meeting.suggestions_open,
          in_calendar: Boolean(meeting.calendar_event_id),
        }}
      />

      {showMinutesFirst ? minutesEditor : null}
      <AgendaManager meetingId={meeting.id} items={rows} />
      {showMinutesFirst ? null : minutesEditor}
    </div>
  );
}
