import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CalendarX } from "lucide-react";

import { SubmitButton } from "@/components/forms/submit-button";
import { TeacherBackLink } from "@/components/teachers/back-link";
import { TeacherEventForm, type EventDefaults } from "@/components/teachers/event-form";
import { requireTeacher } from "@/lib/auth/guards";
import { zonedParts } from "@/lib/calendar/dates";
import { APP_TIMEZONE } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { getMyActiveSubjects } from "@/lib/teachers.server";
import { TEACHER_EVENT_KINDS } from "@/lib/teachers";
import { cancelTeacherEvent } from "@/server/actions/teachers";

export const metadata: Metadata = { title: "Alterar data" };

export default async function DataPage({ params }: PageProps<"/professor/data/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const teacher = await requireTeacher();
  const supabase = await createClient();
  const [{ data: ev }, subjects] = await Promise.all([
    supabase
      .from("calendar_events")
      .select("id, subject_id, kind, title, starts_at, all_day, location, description, subjects(id, name)")
      .eq("id", id)
      .eq("created_by", teacher.id)
      .is("canceled_at", null)
      .maybeSingle(),
    getMyActiveSubjects(teacher.id),
  ]);
  if (!ev) notFound();

  const parts = zonedParts(ev.starts_at, APP_TIMEZONE);
  const kind = (TEACHER_EVENT_KINDS as readonly string[]).includes(ev.kind) ? (ev.kind as EventDefaults["kind"]) : "outro";
  const options = ev.subjects && !subjects.some((s) => s.id === ev.subjects!.id) ? [ev.subjects, ...subjects] : subjects;

  return (
    <div className="flex flex-col gap-5">
      <TeacherBackLink />
      <h1 className="text-[1.85rem] leading-[1.1] font-extrabold tracking-[-0.03em]">Alterar data</h1>
      <TeacherEventForm
        isNew={false}
        subjects={options}
        defaults={{
          id: ev.id,
          subject_id: ev.subject_id ?? "",
          kind,
          title: ev.title,
          date: parts.ymd,
          time: ev.all_day ? "" : parts.hm,
          location: ev.location ?? "",
          description: ev.description ?? "",
        }}
      />
      <form action={cancelTeacherEvent} className="border-t pt-5">
        <input type="hidden" name="id" value={ev.id} />
        <SubmitButton variant="ghost" className="text-destructive w-full" pendingText="Cancelando...">
          <CalendarX aria-hidden />
          Cancelar esta data
        </SubmitButton>
      </form>
    </div>
  );
}
