import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { EventForm } from "@/components/calendar/admin/event-form";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { zonedParts } from "@/lib/calendar/dates";
import { APP_TIMEZONE } from "@/lib/env";
import { listSemesters } from "@/lib/semesters";
import { createClient } from "@/lib/supabase/server";
import { calendarHref } from "../semester";

export const metadata: Metadata = { title: "Editar evento" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function EditEventPage({ params }: PageProps<"/admin/calendario/[id]">) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();

  const supabase = await createClient();
  const { data: event } = await supabase.from("calendar_events").select("*").eq("id", id).maybeSingle();
  if (!event) notFound();

  const [semesters, { data: groups }, { data: subjects }] = await Promise.all([
    listSemesters(),
    supabase.from("practical_groups").select("id, name").eq("semester_id", event.semester_id).order("sort_order"),
    supabase.from("subjects").select("id, name").eq("semester_id", event.semester_id).order("name"),
  ]);
  const semester = semesters.find((s) => s.id === event.semester_id);
  if (!semester) notFound();

  const start = zonedParts(event.starts_at, APP_TIMEZONE);
  const end = event.ends_at ? zonedParts(event.ends_at, APP_TIMEZONE) : null;

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-5">
      <header className="flex flex-col gap-1">
        <h1 className="flex flex-wrap items-center gap-2 text-2xl font-bold tracking-[-0.02em]">
          Editar evento
          {event.canceled_at ? <Badge variant="muted">Cancelado</Badge> : null}
        </h1>
        <p className="text-muted-foreground text-sm">
          {semester.label}. Quem assinou a agenda no celular recebe a alteração na próxima sincronização.
        </p>
      </header>
      <Card>
        <CardContent>
          <EventForm
            semesterId={semester.id}
            groups={groups ?? []}
            subjects={subjects ?? []}
            backHref={calendarHref(semester)}
            initial={{
              id: event.id,
              kind: event.kind,
              title: event.title,
              description: event.description ?? "",
              location: event.location ?? "",
              allDay: event.all_day,
              startDate: start.ymd,
              startTime: event.all_day ? "08:00" : start.hm,
              endDate: end && end.ymd !== start.ymd ? end.ymd : "",
              endTime: end && !event.all_day ? end.hm : "",
              groupId: event.practical_group_id ?? "",
              subjectId: event.subject_id ?? "",
            }}
          />
        </CardContent>
      </Card>
    </div>
  );
}
