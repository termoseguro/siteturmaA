import type { Metadata } from "next";
import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";

import { TeacherBackLink } from "@/components/teachers/back-link";
import { TeacherEventForm } from "@/components/teachers/event-form";
import { requireTeacher } from "@/lib/auth/guards";
import { getMyActiveSubjects } from "@/lib/teachers.server";

export const metadata: Metadata = { title: "Marcar data" };

export default async function NovaDataPage() {
  const teacher = await requireTeacher();
  const subjects = await getMyActiveSubjects(teacher.id);
  if (subjects.length === 0) redirect("/professor/materias");

  return (
    <div className="flex flex-col gap-5">
      <TeacherBackLink />
      <header className="flex flex-col gap-1">
        <h1 className="text-[1.85rem] leading-[1.1] font-extrabold tracking-[-0.03em]">Marcar prova ou entrega</h1>
        <p className="text-muted-foreground text-[0.95rem] text-pretty">
          Entra no calendário da turma e no celular de quem assinou a agenda.
        </p>
      </header>
      <TeacherEventForm
        isNew
        subjects={subjects}
        defaults={{
          id: randomUUID(),
          subject_id: subjects.length === 1 ? subjects[0].id : "",
          kind: "prova",
          title: "",
          date: "",
          time: "",
          location: "",
          description: "",
        }}
      />
    </div>
  );
}
