import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { SubjectForm } from "@/components/schedule/admin/subject-form";
import { Card, CardContent } from "@/components/ui/card";
import { diffDays } from "@/lib/calendar/dates";
import { SUBJECT_COLORS, subjectColor } from "@/lib/schedule/colors";
import { createClient } from "@/lib/supabase/server";
import { materiasHref, resolveAdminSemester } from "../semester";

export const metadata: Metadata = { title: "Nova matéria" };

export default async function NewSubjectPage({ searchParams }: PageProps<"/admin/materias/nova">) {
  const { semestre } = await searchParams;
  const semester = await resolveAdminSemester(semestre);
  if (!semester) notFound();

  // Já começa com uma cor que nenhuma outra matéria usa (ou a menos usada).
  const supabase = await createClient();
  const { data: subjects } = await supabase.from("subjects").select("*").eq("semester_id", semester.id);
  const used = new Map<string, number>();
  for (const s of subjects ?? []) used.set(subjectColor(s), (used.get(subjectColor(s)) ?? 0) + 1);
  const color = [...SUBJECT_COLORS].sort((a, b) => (used.get(a) ?? 0) - (used.get(b) ?? 0))[0];

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-5">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold tracking-[-0.02em]">Nova matéria</h1>
        <p className="text-muted-foreground text-sm">{semester.label}</p>
      </header>
      <Card>
        <CardContent>
          <SubjectForm
            semesterId={semester.id}
            autoColor="violet"
            semesterWeeks={Math.max(1, Math.round(diffDays(semester.starts_on, semester.ends_on) / 7))}
            backHref={materiasHref(semester)}
            initial={{ name: "", code: "", professor: "", totalClasses: "", maxAbsencePct: "25", color }}
          />
        </CardContent>
      </Card>
    </div>
  );
}
