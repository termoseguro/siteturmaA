"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { audit } from "@/lib/audit";
import { requireStaff } from "@/lib/auth/guards";
import { zonedToUtcIso } from "@/lib/calendar/dates";
import { APP_TIMEZONE } from "@/lib/env";
import { EXAM_KINDS, examName } from "@/lib/exams";
import { queueExamWhatsApp } from "@/lib/exams/fanout";
import { ATTACHMENT_MAX_BYTES } from "@/lib/files";
import { fieldErrorsFrom, type ActionState } from "@/lib/forms";
import { runOnce } from "@/lib/idempotency";
import { createClient } from "@/lib/supabase/server";

// Matéria das provas. Só a representação publica (o aluno só lê).
// Server Actions são endpoints públicos: toda action confere o papel de novo.

export type ExamActionState = ActionState & { id?: string };

const str = (fd: FormData, k: string) => {
  const v = fd.get(k);
  return typeof v === "string" ? v : "";
};
const blankToNull = (v: string) => (v.trim() === "" ? null : v.trim());
const optionalText = (max: number) =>
  z
    .string()
    .transform(blankToNull)
    .pipe(z.string().max(max, `Máximo de ${max} caracteres.`).nullable());
const optionalUuid = z.string().transform(blankToNull).pipe(z.uuid().nullable());
const optionalTime = z
  .string()
  .transform(blankToNull)
  .pipe(z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Hora inválida.").nullable());

const examSchema = z
  .object({
    id: optionalUuid,
    subject_id: z.uuid("Escolha a matéria."),
    kind: z.enum(EXAM_KINDS, "Escolha qual prova."),
    label: z
      .string()
      .transform(blankToNull)
      .pipe(z.string().min(2, "Mínimo de 2 letras.").max(60, "Máximo de 60 caracteres.").nullable()),
    practical_group_id: optionalUuid,
    has_date: z.boolean(),
    date: z.string().transform(blankToNull).pipe(z.iso.date("Data inválida.").nullable()),
    start_time: optionalTime,
    end_time: optionalTime,
    location: optionalText(120),
    content_md: z
      .string()
      .transform((v) => blankToNull(v.replace(/\r\n/g, "\n")))
      .pipe(z.string().max(8000, "Máximo de 8.000 caracteres.").nullable()),
    status: z.enum(["rascunho", "publicado"]),
    notify: z.boolean(),
  })
  .superRefine((v, ctx) => {
    if (v.kind === "outra" && !v.label) {
      ctx.addIssue({ code: "custom", path: ["label"], message: "Dê um nome para a prova (ex.: OSCE)." });
    }
    if (v.has_date && !v.date) ctx.addIssue({ code: "custom", path: ["date"], message: "Informe a data." });
    if (v.has_date && v.start_time && v.end_time && v.end_time <= v.start_time) {
      ctx.addIssue({ code: "custom", path: ["end_time"], message: "O fim precisa ser depois do início." });
    }
  });

function fanoutMessage(r: { queued: number; noTargets: boolean; missingGroups: string[] }): string | null {
  if (r.noTargets) {
    return r.missingGroups.length
      ? `Não foi para o WhatsApp: ${r.missingGroups.join(", ")} ainda não tem grupo cadastrado.`
      : "Não foi para o WhatsApp: nenhum grupo de WhatsApp cadastrado.";
  }
  if (r.queued) return `${r.queued === 1 ? "1 mensagem entrou" : `${r.queued} mensagens entraram`} na fila do WhatsApp.`;
  return null;
}

function revalidateExams() {
  revalidatePath("/", "layout");
}

export async function saveExam(_prev: ExamActionState, formData: FormData): Promise<ExamActionState> {
  const staff = await requireStaff();
  return runOnce(`exam:${staff.id}`, formData, async () => {
    const parsed = examSchema.safeParse({
      id: str(formData, "id"),
      subject_id: str(formData, "subject_id"),
      kind: str(formData, "kind"),
      label: str(formData, "label"),
      practical_group_id: str(formData, "practical_group_id"),
      has_date: formData.get("has_date") === "on",
      date: str(formData, "date"),
      start_time: str(formData, "start_time"),
      end_time: str(formData, "end_time"),
      location: str(formData, "location"),
      content_md: str(formData, "content_md"),
      status: str(formData, "status") === "rascunho" ? "rascunho" : "publicado",
      notify: formData.get("notify") === "on",
    });
    if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), message: "Revise os campos." };
    const v = parsed.data;

    // Sem hora = dia inteiro (a faculdade às vezes só divulga o dia).
    const allDay = !v.start_time;
    const starts_at = v.has_date && v.date ? zonedToUtcIso(v.date, v.start_time ?? "00:00", APP_TIMEZONE) : null;
    const ends_at = starts_at && v.start_time && v.end_time ? zonedToUtcIso(v.date!, v.end_time, APP_TIMEZONE) : null;

    const supabase = await createClient();
    // O banco também preenche o semestre pela matéria; aqui serve para validar a matéria.
    const { data: subject } = await supabase.from("subjects").select("semester_id").eq("id", v.subject_id).maybeSingle();
    if (!subject) return { fieldErrors: { subject_id: "Matéria não encontrada." }, message: "Escolha a matéria de novo." };
    const values = {
      semester_id: subject.semester_id,
      subject_id: v.subject_id,
      kind: v.kind,
      label: v.label,
      practical_group_id: v.practical_group_id,
      starts_at,
      ends_at,
      all_day: starts_at ? allDay : false,
      location: v.location,
      content_md: v.content_md,
      status: v.status,
    };
    const query = v.id
      ? supabase.from("exams").update(values).eq("id", v.id)
      : supabase.from("exams").insert({ ...values, source: "site", created_by: staff.id });
    const { data, error } = await query
      .select("id, semester_id, kind, label, practical_group_id, starts_at, ends_at, all_day, location, content_md, status, subjects(name), semesters(code), exam_files(id)")
      .single();
    if (error || !data) {
      if (error?.code === "23505") {
        return {
          fieldErrors: { kind: "Essa prova já existe para esta matéria." },
          message: "Já existe essa prova nessa matéria. Edite a que já está publicada ou use o complemento (ex.: prática).",
        };
      }
      return { message: "Não foi possível salvar. Confira a internet e tente de novo." };
    }

    const name = `${examName(data.kind, data.label)} de ${data.subjects?.name ?? "matéria"}`;
    const messages = [
      data.status === "publicado"
        ? `${name} publicada${starts_at ? " e na Agenda" : ""}.`
        : `${name} salva como rascunho. Só a representação vê.`,
    ];
    let whatsapp: { queued: number; missing: string[] } | null = null;
    if (data.status === "publicado" && v.notify && data.semesters) {
      try {
        const r = await queueExamWhatsApp(
          supabase,
          { ...data, subject_name: data.subjects?.name ?? "", files_count: data.exam_files.length },
          data.semesters.code,
        );
        whatsapp = { queued: r.queued, missing: r.missingGroups };
        const text = fanoutMessage(r);
        if (text) messages.push(text);
      } catch (e) {
        console.error("[provas] fila do WhatsApp", e);
        messages.push("Não deu para colocar na fila do WhatsApp agora. Salve de novo para tentar outra vez.");
      }
    }

    await audit(staff.id, v.id ? "exam.update" : "exam.create", "exam", data.id, { name, status: data.status, whatsapp });
    revalidateExams();
    return { ok: true, id: data.id, message: messages.join(" ") };
  });
}

export async function deleteExam(examId: string): Promise<ActionState> {
  const staff = await requireStaff();
  const id = z.uuid().safeParse(examId);
  if (!id.success) return { message: "Prova inválida." };
  const supabase = await createClient();
  const { data: files } = await supabase.from("exam_files").select("file_path").eq("exam_id", id.data);
  const { data, error } = await supabase.from("exams").delete().eq("id", id.data).select("kind, label");
  if (error || !data?.length) return { message: "Não foi possível excluir." };
  const paths = (files ?? []).map((f) => f.file_path).filter((p): p is string => Boolean(p));
  if (paths.length) await supabase.storage.from("provas").remove(paths);
  await audit(staff.id, "exam.delete", "exam", id.data, { name: examName(data[0].kind, data[0].label) });
  revalidateExams();
  return { ok: true, message: "Prova excluída. Na Agenda ela aparece como cancelada." };
}

const fileSchema = z.object({
  exam_id: z.uuid(),
  title: z.string().trim().min(2, "Dê um nome ao anexo.").max(140, "Máximo de 140 caracteres."),
  url: z
    .string()
    .trim()
    .transform(blankToNull)
    .pipe(z.url({ protocol: /^https?$/, error: "Cole um link que comece com https://" }).max(1000).nullable()),
  file_path: optionalText(400),
  file_name: optionalText(200),
  file_size: z
    .string()
    .transform((v) => (v === "" ? null : Number(v)))
    .pipe(z.number().int().min(0).max(ATTACHMENT_MAX_BYTES, "Arquivo maior que 25 MB.").nullable()),
  mime_type: optionalText(120),
});

export async function addExamFile(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const staff = await requireStaff();
  return runOnce(`exam-file:${staff.id}`, formData, async () => {
    const parsed = fileSchema.safeParse({
      exam_id: str(formData, "exam_id"),
      title: str(formData, "title"),
      url: str(formData, "url"),
      file_path: str(formData, "file_path"),
      file_name: str(formData, "file_name"),
      file_size: str(formData, "file_size"),
      mime_type: str(formData, "mime_type"),
    });
    if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), message: "Revise os campos." };
    const f = parsed.data;
    if (!f.file_path && !f.url) return { fieldErrors: { url: "Anexe um arquivo ou cole um link." }, message: "Falta o arquivo ou o link." };
    if (f.file_path && !f.file_path.startsWith(`${f.exam_id}/`)) return { message: "Arquivo inválido." };

    const supabase = await createClient();
    const { error } = await supabase.from("exam_files").insert({
      exam_id: f.exam_id,
      title: f.title,
      url: f.file_path ? null : f.url,
      file_path: f.file_path,
      file_name: f.file_path ? f.file_name : null,
      file_size: f.file_path ? f.file_size : null,
      mime_type: f.file_path ? f.mime_type : null,
      created_by: staff.id,
    });
    if (error) return { message: "Não foi possível anexar. Tente de novo." };
    await audit(staff.id, "exam.file_add", "exam", f.exam_id, { title: f.title });
    revalidateExams();
    return { ok: true, message: "Anexo adicionado." };
  });
}

export async function deleteExamFile(fileId: string): Promise<ActionState> {
  const staff = await requireStaff();
  const id = z.uuid().safeParse(fileId);
  if (!id.success) return { message: "Anexo inválido." };
  const supabase = await createClient();
  const { data, error } = await supabase.from("exam_files").delete().eq("id", id.data).select("exam_id, title, file_path");
  if (error || !data?.length) return { message: "Não foi possível remover." };
  if (data[0].file_path) await supabase.storage.from("provas").remove([data[0].file_path]);
  await audit(staff.id, "exam.file_delete", "exam", data[0].exam_id, { title: data[0].title });
  revalidateExams();
  return { ok: true, message: "Anexo removido." };
}
