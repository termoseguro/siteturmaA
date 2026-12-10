import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { SlotForm } from "@/components/schedule/admin/slot-form";
import { Card, CardContent } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";
import { materiasHref, resolveAdminSemester } from "../../semester";

export const metadata: Metadata = { title: "Novo horário" };

export default async function NewSlotPage({ searchParams }: PageProps<"/admin/materias/horario/novo">) {
  const { semestre, materia } = await searchParams;
  const semester = await resolveAdminSemester(semestre);
  if (!semester) notFound();

  const supabase = await createClient();
  const [{ data: subjects }, { data: groups }] = await Promise.all([
    supabase.from("subjects").select("id, name").eq("semester_id", semester.id).order("name"),
    supabase.from("practical_groups").select("id, name").eq("semester_id", semester.id).order("sort_order"),
  ]);
  const subjectId = typeof materia === "string" && subjects?.some((s) => s.id === materia) ? materia : "";

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-5">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold tracking-[-0.02em]">Novo horário</h1>
        <p className="text-muted-foreground text-sm">{semester.label}</p>
      </header>
      <Card>
        <CardContent>
          <SlotForm
            semesterId={semester.id}
            subjects={subjects ?? []}
            groups={groups ?? []}
            backHref={materiasHref(semester)}
            initial={{ subjectId, weekday: 1, start: "08:00", end: "10:00", room: "", notes: "", groupId: "" }}
          />
        </CardContent>
      </Card>
    </div>
  );
}
