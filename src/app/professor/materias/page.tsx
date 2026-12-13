import type { Metadata } from "next";

import { TeacherBackLink } from "@/components/teachers/back-link";
import { MySubjectsForm } from "@/components/teachers/my-subjects-form";
import { requireTeacher } from "@/lib/auth/guards";
import { getActiveSemester } from "@/lib/semesters";
import { createClient } from "@/lib/supabase/server";
import { getMyActiveSubjects } from "@/lib/teachers.server";

export const metadata: Metadata = { title: "Minhas matérias" };

export default async function MateriasPage() {
  const teacher = await requireTeacher();
  const semester = await getActiveSemester();
  const supabase = await createClient();
  const [{ data: all }, mine] = await Promise.all([
    semester
      ? supabase.from("subjects").select("id, name").eq("semester_id", semester.id).order("name")
      : Promise.resolve({ data: [] as { id: string; name: string }[] }),
    getMyActiveSubjects(teacher.id),
  ]);

  return (
    <div className="flex flex-col gap-5">
      <TeacherBackLink />
      <header className="flex flex-col gap-1">
        <h1 id="subjects-title" className="text-[1.85rem] leading-[1.1] font-extrabold tracking-[-0.03em]">
          Suas matérias
        </h1>
        <p className="text-muted-foreground text-[0.95rem] text-pretty">
          Marque as matérias que você dá {semester ? `no ${semester.label}` : "neste semestre"}. Não achou a sua? Avise o
          delegado da turma para cadastrá-la.
        </p>
      </header>
      <MySubjectsForm subjects={all ?? []} selected={mine.map((s) => s.id)} />
    </div>
  );
}
