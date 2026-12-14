import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ExamForm } from "@/components/exams/admin/exam-form";
import { Card, CardContent } from "@/components/ui/card";
import { isExamKind } from "@/lib/exams";
import { getActiveSemester } from "@/lib/semesters";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Nova prova" };

export default async function NewExamPage({ searchParams }: PageProps<"/admin/provas/nova">) {
  const { materia, tipo } = await searchParams;
  const semester = await getActiveSemester();
  if (!semester) notFound();

  const supabase = await createClient();
  const [{ data: subjects }, { data: groups }, { count: waGroups }] = await Promise.all([
    supabase.from("subjects").select("id, name").eq("semester_id", semester.id).order("name"),
    supabase.from("practical_groups").select("id, name").eq("semester_id", semester.id).order("sort_order"),
    supabase.from("whatsapp_groups").select("id", { count: "exact", head: true }).eq("semester_id", semester.id).eq("is_active", true),
  ]);
  const subjectId = typeof materia === "string" && subjects?.some((s) => s.id === materia) ? materia : "";

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-5">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold tracking-[-0.02em]">Nova prova</h1>
        <p className="text-muted-foreground text-sm text-pretty">
          Pode publicar só com a matéria e completar a data depois. Os anexos (lista de temas, PDF) entram no passo seguinte.
        </p>
      </header>
      <Card>
        <CardContent>
          <ExamForm
            subjects={subjects ?? []}
            groups={groups ?? []}
            hasWhatsAppGroups={Boolean(waGroups)}
            initial={{
              subjectId,
              kind: isExamKind(tipo) ? tipo : "p1",
              label: "",
              groupId: "",
              hasDate: true,
              date: "",
              startTime: "",
              endTime: "",
              location: "",
              content: "",
              status: "rascunho",
            }}
          />
        </CardContent>
      </Card>
    </div>
  );
}
