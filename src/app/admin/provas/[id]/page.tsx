import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarCheck } from "lucide-react";

import { DeleteExamButton } from "@/components/exams/admin/delete-exam-button";
import { ExamFilesEditor } from "@/components/exams/admin/exam-files-editor";
import { ExamForm } from "@/components/exams/admin/exam-form";
import { Card, CardContent } from "@/components/ui/card";
import { zonedParts } from "@/lib/calendar/dates";
import { APP_TIMEZONE } from "@/lib/env";
import { examName, isExamKind } from "@/lib/exams";
import { fileTypeLabel, formatBytes, urlHost } from "@/lib/files";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Editar prova" };

export default async function EditExamPage({ params, searchParams }: PageProps<"/admin/provas/[id]">) {
  const { id } = await params;
  const { nova } = await searchParams;
  const supabase = await createClient();
  const { data: exam } = await supabase
    .from("exams")
    .select(
      "id, semester_id, subject_id, kind, label, practical_group_id, starts_at, ends_at, all_day, location, content_md, status, calendar_event_id, subjects(name), exam_files(id, title, url, file_path, file_name, file_size, mime_type, created_at)",
    )
    .eq("id", id)
    .maybeSingle();
  if (!exam || !isExamKind(exam.kind)) notFound();

  const [{ data: subjects }, { data: groups }, { count: waGroups }] = await Promise.all([
    supabase.from("subjects").select("id, name").eq("semester_id", exam.semester_id).order("name"),
    supabase.from("practical_groups").select("id, name").eq("semester_id", exam.semester_id).order("sort_order"),
    supabase.from("whatsapp_groups").select("id", { count: "exact", head: true }).eq("semester_id", exam.semester_id).eq("is_active", true),
  ]);

  const start = exam.starts_at ? zonedParts(exam.starts_at, APP_TIMEZONE) : null;
  const end = exam.ends_at ? zonedParts(exam.ends_at, APP_TIMEZONE) : null;
  const files = [...exam.exam_files]
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
    .map((f) => ({
      id: f.id,
      title: f.title,
      href: f.file_path ? `/api/arquivos/prova/${f.id}` : (f.url ?? "#"),
      meta: f.file_path ? [fileTypeLabel(f.mime_type, f.file_name), formatBytes(f.file_size)].filter(Boolean).join(" · ") : urlHost(f.url ?? ""),
    }));
  const title = `${examName(exam.kind, exam.label)} · ${exam.subjects?.name ?? ""}`;

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-5">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold tracking-[-0.02em] text-balance">{title}</h1>
        {exam.status === "publicado" && exam.calendar_event_id && exam.starts_at ? (
          <p className="text-muted-foreground inline-flex items-center gap-1.5 text-sm">
            <CalendarCheck className="text-success size-4" aria-hidden />
            Na Agenda da turma. Mudar a data aqui ou lá atualiza os dois.
          </p>
        ) : (
          <p className="text-muted-foreground text-sm">
            {exam.status === "rascunho" ? "Rascunho: só a representação vê." : "Sem data: ainda não está na Agenda."}
          </p>
        )}
      </header>

      {nova === "1" ? (
        <p className="bg-success/10 text-success rounded-xl px-3.5 py-3 text-sm font-medium text-pretty">
          Prova salva. Se a faculdade mandou uma lista de temas ou um PDF, anexe abaixo.
        </p>
      ) : null}

      <Card>
        <CardContent>
          <ExamForm
            subjects={subjects ?? []}
            groups={groups ?? []}
            hasWhatsAppGroups={Boolean(waGroups)}
            initial={{
              id: exam.id,
              subjectId: exam.subject_id,
              kind: exam.kind,
              label: exam.label ?? "",
              groupId: exam.practical_group_id ?? "",
              hasDate: Boolean(start),
              date: start?.ymd ?? "",
              startTime: start && !exam.all_day ? start.hm : "",
              endTime: end && !exam.all_day ? end.hm : "",
              location: exam.location ?? "",
              content: exam.content_md ?? "",
              status: exam.status === "rascunho" ? "rascunho" : "publicado",
            }}
          />
        </CardContent>
      </Card>

      <section aria-labelledby="anexos" className="flex flex-col gap-3">
        <div>
          <h2 id="anexos" className="text-lg font-bold tracking-[-0.02em]">
            Anexos
          </h2>
          <p className="text-muted-foreground text-sm">Lista de temas, edital ou PDF da faculdade. A turma baixa pelo portal.</p>
        </div>
        <ExamFilesEditor examId={exam.id} files={files} />
      </section>

      <div className="flex items-center justify-between gap-3 border-t pt-4">
        <Link href="/admin/provas" className="text-primary text-sm font-semibold hover:underline">
          Voltar para a lista
        </Link>
        <DeleteExamButton examId={exam.id} />
      </div>
    </div>
  );
}
