import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EyeOff } from "lucide-react";

import { SubmitButton } from "@/components/forms/submit-button";
import { TeacherBackLink } from "@/components/teachers/back-link";
import { NoteForm } from "@/components/teachers/note-form";
import { requireTeacher } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { getMyActiveSubjects } from "@/lib/teachers.server";
import { archiveTeacherNote } from "@/server/actions/teachers";

export const metadata: Metadata = { title: "Corrigir recado" };

export default async function RecadoPage({ params }: PageProps<"/professor/recado/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const teacher = await requireTeacher();
  const supabase = await createClient();
  const [{ data: note }, subjects] = await Promise.all([
    supabase
      .from("announcements")
      .select("id, subject_id, title, body_md, is_urgent, status, subjects(id, name)")
      .eq("id", id)
      .eq("created_by", teacher.id)
      .eq("status", "published")
      .maybeSingle(),
    getMyActiveSubjects(teacher.id),
  ]);
  if (!note) notFound();
  // A matéria do recado pode ser de outro semestre: entra na lista para não sumir do campo.
  const options =
    note.subjects && !subjects.some((s) => s.id === note.subjects!.id) ? [note.subjects, ...subjects] : subjects;

  return (
    <div className="flex flex-col gap-5">
      <TeacherBackLink />
      <h1 className="text-[1.85rem] leading-[1.1] font-extrabold tracking-[-0.03em]">Corrigir recado</h1>
      <NoteForm
        isNew={false}
        subjects={options}
        defaults={{
          id: note.id,
          subject_id: note.subject_id ?? "",
          title: note.title,
          body: note.body_md,
          is_urgent: note.is_urgent,
        }}
      />
      <form action={archiveTeacherNote} className="border-t pt-5">
        <input type="hidden" name="id" value={note.id} />
        <SubmitButton variant="ghost" className="text-destructive w-full" pendingText="Tirando do ar...">
          <EyeOff aria-hidden />
          Tirar este recado do portal
        </SubmitButton>
      </form>
    </div>
  );
}
