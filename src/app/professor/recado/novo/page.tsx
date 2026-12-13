import type { Metadata } from "next";
import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";

import { TeacherBackLink } from "@/components/teachers/back-link";
import { NoteForm } from "@/components/teachers/note-form";
import { requireTeacher } from "@/lib/auth/guards";
import { getMyActiveSubjects } from "@/lib/teachers.server";

export const metadata: Metadata = { title: "Novo recado" };

export default async function NovoRecadoPage() {
  const teacher = await requireTeacher();
  const subjects = await getMyActiveSubjects(teacher.id);
  if (subjects.length === 0) redirect("/professor/materias");

  return (
    <div className="flex flex-col gap-5">
      <TeacherBackLink />
      <header className="flex flex-col gap-1">
        <h1 className="text-[1.85rem] leading-[1.1] font-extrabold tracking-[-0.03em]">Recado para a turma</h1>
        <p className="text-muted-foreground text-[0.95rem] text-pretty">
          Publica na hora no portal, com seu nome e a matéria. Dá para corrigir ou tirar do ar depois.
        </p>
      </header>
      <NoteForm
        isNew
        subjects={subjects}
        // O id nasce aqui: clique duplo vira o mesmo recado, não dois.
        defaults={{ id: randomUUID(), subject_id: subjects.length === 1 ? subjects[0].id : "", title: "", body: "", is_urgent: false }}
      />
    </div>
  );
}
