import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { EventForm } from "@/components/calendar/admin/event-form";
import { Card, CardContent } from "@/components/ui/card";
import { todayYmd } from "@/lib/calendar/dates";
import { EVENT_KINDS, type EventKind } from "@/lib/calendar/kinds";
import { APP_TIMEZONE } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { calendarHref, resolveAdminSemester } from "../semester";

export const metadata: Metadata = { title: "Novo evento" };

export default async function NewEventPage({ searchParams }: PageProps<"/admin/calendario/novo">) {
  const { semestre, tipo, data } = await searchParams;
  const semester = await resolveAdminSemester(semestre);
  if (!semester) notFound();

  const supabase = await createClient();
  const [{ data: groups }, { data: subjects }] = await Promise.all([
    supabase.from("practical_groups").select("id, name").eq("semester_id", semester.id).order("sort_order"),
    supabase.from("subjects").select("id, name").eq("semester_id", semester.id).order("name"),
  ]);

  const kind = EVENT_KINDS.includes(tipo as EventKind) ? (tipo as EventKind) : "prova";
  const today = todayYmd(APP_TIMEZONE);
  const startDate = typeof data === "string" && /^\d{4}-\d{2}-\d{2}$/.test(data) ? data : today < semester.starts_on ? semester.starts_on : today;

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-5">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold tracking-[-0.02em]">Novo evento</h1>
        <p className="text-muted-foreground text-sm">{semester.label}</p>
      </header>
      <Card>
        <CardContent>
          <EventForm
            semesterId={semester.id}
            groups={groups ?? []}
            subjects={subjects ?? []}
            backHref={calendarHref(semester)}
            initial={{
              kind,
              title: "",
              description: "",
              location: "",
              allDay: kind === "feriado",
              startDate,
              startTime: "08:00",
              endDate: "",
              endTime: "",
              groupId: "",
              subjectId: "",
            }}
          />
        </CardContent>
      </Card>
    </div>
  );
}
