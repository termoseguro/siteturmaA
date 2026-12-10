import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ScheduleImportForm } from "@/components/schedule/admin/import-form";
import { Card, CardContent } from "@/components/ui/card";
import { diffDays } from "@/lib/calendar/dates";
import { hm, slotKey } from "@/lib/schedule/rules";
import { createClient } from "@/lib/supabase/server";
import { materiasHref, resolveAdminSemester } from "../semester";

export const metadata: Metadata = { title: "Importar grade" };

export default async function ImportSchedulePage({ searchParams }: PageProps<"/admin/materias/importar">) {
  const { semestre } = await searchParams;
  const semester = await resolveAdminSemester(semestre);
  if (!semester) notFound();

  const supabase = await createClient();
  const [{ data: subjects }, { data: groups }, { data: slots }] = await Promise.all([
    supabase.from("subjects").select("id, name").eq("semester_id", semester.id).order("name"),
    supabase.from("practical_groups").select("id, name").eq("semester_id", semester.id).order("sort_order"),
    supabase
      .from("class_schedule")
      .select("weekday, starts_at, ends_at, practical_group_id, subjects!inner(name, semester_id)")
      .eq("subjects.semester_id", semester.id),
  ]);
  const existingKeys = (slots ?? []).map((s) =>
    slotKey(s.weekday, hm(s.starts_at), hm(s.ends_at), s.subjects.name, s.practical_group_id),
  );

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-5">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold tracking-[-0.02em]">Importar grade</h1>
        <p className="text-muted-foreground text-sm text-pretty">
          Cole a grade semanal de {semester.label}. Confira a prévia; nada é salvo antes de você confirmar.
        </p>
      </header>
      <Card>
        <CardContent>
          <ScheduleImportForm
            semesterId={semester.id}
            semesterDays={diffDays(semester.starts_on, semester.ends_on)}
            subjects={subjects ?? []}
            groups={groups ?? []}
            existingKeys={existingKeys}
            backHref={materiasHref(semester)}
          />
        </CardContent>
      </Card>
    </div>
  );
}
