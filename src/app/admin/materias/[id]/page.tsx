import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";

import { SubjectForm } from "@/components/schedule/admin/subject-form";
import { Card, CardContent } from "@/components/ui/card";
import { diffDays } from "@/lib/calendar/dates";
import { isSubjectColor, subjectColor } from "@/lib/schedule/colors";
import { classUnits, hm } from "@/lib/schedule/rules";
import { createClient } from "@/lib/supabase/server";
import { materiasHref, resolveAdminSemester } from "../semester";

export const metadata: Metadata = { title: "Editar matéria" };

export default async function EditSubjectPage({ params, searchParams }: PageProps<"/admin/materias/[id]">) {
  const [{ id }, { semestre }] = await Promise.all([params, searchParams]);
  if (!z.uuid().safeParse(id).success) notFound();
  const semester = await resolveAdminSemester(semestre);
  if (!semester) notFound();

  const supabase = await createClient();
  const [{ data: subject }, { data: slots }] = await Promise.all([
    supabase.from("subjects").select("*").eq("id", id).eq("semester_id", semester.id).maybeSingle(),
    supabase.from("class_schedule").select("starts_at, ends_at, practical_group_id").eq("subject_id", id),
  ]);
  if (!subject) notFound();

  // Horas por semana para sugerir a carga: turma toda + um grupo (grupos rodam em paralelo).
  const whole = (slots ?? []).filter((s) => !s.practical_group_id);
  const perGroup = new Map<string, number>();
  for (const s of slots ?? []) {
    if (s.practical_group_id) {
      perGroup.set(s.practical_group_id, (perGroup.get(s.practical_group_id) ?? 0) + classUnits(hm(s.starts_at), hm(s.ends_at)));
    }
  }
  const weeklyHours = whole.reduce((n, s) => n + classUnits(hm(s.starts_at), hm(s.ends_at)), 0) + Math.max(0, ...perGroup.values());

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-5">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold tracking-[-0.02em]">{subject.name}</h1>
        <p className="text-muted-foreground text-sm">{semester.label}</p>
      </header>
      <Card>
        <CardContent>
          <SubjectForm
            semesterId={semester.id}
            autoColor={subjectColor({ id: subject.id })}
            weeklyHours={weeklyHours}
            semesterWeeks={Math.max(1, Math.round(diffDays(semester.starts_on, semester.ends_on) / 7))}
            backHref={materiasHref(semester)}
            initial={{
              id: subject.id,
              name: subject.name,
              code: subject.code ?? "",
              professor: subject.professor ?? "",
              totalClasses: String(subject.total_classes),
              maxAbsencePct: String(subject.max_absence_pct).replace(".", ","),
              color: isSubjectColor(subject.color) ? subject.color : "",
            }}
          />
        </CardContent>
      </Card>
    </div>
  );
}
