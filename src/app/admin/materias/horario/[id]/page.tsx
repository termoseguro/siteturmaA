import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";

import { SlotForm } from "@/components/schedule/admin/slot-form";
import { Card, CardContent } from "@/components/ui/card";
import { hm, WEEKDAY_NAMES } from "@/lib/schedule/rules";
import { createClient } from "@/lib/supabase/server";
import { materiasHref, resolveAdminSemester } from "../../semester";

export const metadata: Metadata = { title: "Editar horário" };

export default async function EditSlotPage({ params, searchParams }: PageProps<"/admin/materias/horario/[id]">) {
  const [{ id }, { semestre }] = await Promise.all([params, searchParams]);
  if (!z.uuid().safeParse(id).success) notFound();
  const semester = await resolveAdminSemester(semestre);
  if (!semester) notFound();

  const supabase = await createClient();
  const [{ data: slot }, { data: subjects }, { data: groups }] = await Promise.all([
    supabase
      .from("class_schedule")
      .select("*, subjects!inner(name, semester_id)")
      .eq("id", id)
      .eq("subjects.semester_id", semester.id)
      .maybeSingle(),
    supabase.from("subjects").select("id, name").eq("semester_id", semester.id).order("name"),
    supabase.from("practical_groups").select("id, name").eq("semester_id", semester.id).order("sort_order"),
  ]);
  if (!slot) notFound();

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-5">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold tracking-[-0.02em]">{slot.subjects.name}</h1>
        <p data-numeric className="text-muted-foreground text-sm">
          {WEEKDAY_NAMES[slot.weekday]}, {hm(slot.starts_at)}–{hm(slot.ends_at)}
        </p>
      </header>
      <Card>
        <CardContent>
          <SlotForm
            semesterId={semester.id}
            subjects={subjects ?? []}
            groups={groups ?? []}
            backHref={materiasHref(semester)}
            initial={{
              id: slot.id,
              subjectId: slot.subject_id,
              weekday: slot.weekday,
              start: hm(slot.starts_at),
              end: hm(slot.ends_at),
              room: slot.room ?? "",
              notes: slot.notes ?? "",
              groupId: slot.practical_group_id ?? "",
            }}
          />
        </CardContent>
      </Card>
    </div>
  );
}
