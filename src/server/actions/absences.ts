"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireStudent } from "@/lib/auth/guards";
import { isValidYmd, todayYmd } from "@/lib/calendar/dates";
import { APP_TIMEZONE } from "@/lib/env";
import { fieldErrorsFrom, type ActionState } from "@/lib/forms";
import { runOnce } from "@/lib/idempotency";
import { listSemesters } from "@/lib/semesters";
import { createClient } from "@/lib/supabase/server";

// Faltas são do próprio aluno: tudo com o cliente do aluno (RLS "absences: self").
// Nada daqui vai para IA, WhatsApp nem para o painel do delegado.

const MAX_PER_DAY = 12; // mesmo teto do banco (absences.quantity)

const day = z.string().refine(isValidYmd, "Data inválida.");

const logSchema = z.object({
  subject_id: z.uuid("Escolha a matéria."),
  occurred_on: day,
  quantity: z.coerce.number().int().min(1, "Pelo menos 1 aula.").max(MAX_PER_DAY, `No máximo ${MAX_PER_DAY} aulas.`),
});

/** Como desfazer o último lançamento: apagar o registro novo ou voltar à quantidade anterior. */
export type AbsenceUndo = { id: string; previous: number | null };

export type LogResult = ActionState & { undo?: AbsenceUndo };

/** Lança falta(s). Se já houver falta nessa matéria nesse dia, soma. */
export async function logAbsence(_prev: ActionState, formData: FormData): Promise<LogResult> {
  const profile = await requireStudent();
  return runOnce(`absence:${profile.id}`, formData, () => persistLog(profile.id, formData));
}

async function persistLog(studentId: string, formData: FormData): Promise<LogResult> {
  const parsed = logSchema.safeParse({
    subject_id: formData.get("subject_id") ?? "",
    occurred_on: formData.get("occurred_on") ?? "",
    quantity: formData.get("quantity") ?? "1",
  });
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), message: "Revise os campos." };
  const v = parsed.data;

  if (v.occurred_on > todayYmd(APP_TIMEZONE)) {
    return { fieldErrors: { occurred_on: "Não dá para lançar falta de um dia que ainda não chegou." } };
  }

  const supabase = await createClient();
  const { data: subject } = await supabase.from("subjects").select("id, name, semester_id").eq("id", v.subject_id).maybeSingle();
  if (!subject) return { fieldErrors: { subject_id: "Matéria não encontrada." } };
  const semester = (await listSemesters()).find((s) => s.id === subject.semester_id);
  if (semester && (v.occurred_on < semester.starts_on || v.occurred_on > semester.ends_on)) {
    return { fieldErrors: { occurred_on: "Essa data está fora do semestre." } };
  }

  const label = `${v.quantity} ${v.quantity === 1 ? "falta" : "faltas"} em ${subject.name}`;

  for (let attempt = 0; attempt < 2; attempt++) {
    const { data: existing } = await supabase
      .from("absences")
      .select("id, quantity")
      .eq("student_id", studentId)
      .eq("subject_id", v.subject_id)
      .eq("occurred_on", v.occurred_on)
      .maybeSingle();

    if (existing) {
      const total = existing.quantity + v.quantity;
      if (total > MAX_PER_DAY) {
        return { message: `Nesse dia você já tem ${existing.quantity} em ${subject.name}. O máximo é ${MAX_PER_DAY} por dia.` };
      }
      const { error } = await supabase.from("absences").update({ quantity: total }).eq("id", existing.id).eq("student_id", studentId);
      if (error) return { message: "Não foi possível lançar. Tente de novo." };
      revalidatePath("/", "layout");
      return { ok: true, message: `${label}. Total do dia: ${total}.`, undo: { id: existing.id, previous: existing.quantity } };
    }

    const { data, error } = await supabase
      .from("absences")
      .insert({ student_id: studentId, subject_id: v.subject_id, occurred_on: v.occurred_on, quantity: v.quantity })
      .select("id")
      .single();
    if (!error && data) {
      revalidatePath("/", "layout");
      return { ok: true, message: `${label}.`, undo: { id: data.id, previous: null } };
    }
    // Corrida com outro lançamento do mesmo dia (unique): tenta somar.
    if (error?.code !== "23505") return { message: "Não foi possível lançar. Tente de novo." };
  }
  return { message: "Não foi possível lançar. Tente de novo." };
}

const undoSchema = z.object({ id: z.uuid(), previous: z.number().int().min(1).max(MAX_PER_DAY).nullable() });

/** Desfaz o último lançamento (botão do toast). */
export async function undoAbsenceLog(undo: AbsenceUndo): Promise<ActionState> {
  const profile = await requireStudent();
  const parsed = undoSchema.safeParse(undo);
  if (!parsed.success) return { message: "Não foi possível desfazer." };
  const supabase = await createClient();
  const { id, previous } = parsed.data;
  const { error } =
    previous === null
      ? await supabase.from("absences").delete().eq("id", id).eq("student_id", profile.id)
      : await supabase.from("absences").update({ quantity: previous }).eq("id", id).eq("student_id", profile.id);
  if (error) return { message: "Não foi possível desfazer." };
  revalidatePath("/", "layout");
  return { ok: true, message: "Lançamento desfeito." };
}

export type AbsenceSnapshot = { subject_id: string; occurred_on: string; quantity: number; note: string | null };

/** Apaga um lançamento do histórico e devolve os dados para o "Desfazer". */
export async function deleteAbsence(absenceId: string): Promise<ActionState & { snapshot?: AbsenceSnapshot }> {
  const profile = await requireStudent();
  const id = z.uuid().safeParse(absenceId);
  if (!id.success) return { message: "Lançamento inválido." };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("absences")
    .delete()
    .eq("id", id.data)
    .eq("student_id", profile.id)
    .select("subject_id, occurred_on, quantity, note");
  if (error || !data?.length) return { message: "Não foi possível apagar." };
  revalidatePath("/", "layout");
  return { ok: true, message: "Falta apagada.", snapshot: data[0] };
}

const snapshotSchema = z.object({
  subject_id: z.uuid(),
  occurred_on: day,
  quantity: z.number().int().min(1).max(MAX_PER_DAY),
  note: z.string().max(200).nullable(),
});

/** Desfaz a exclusão: devolve o lançamento como estava. */
export async function restoreAbsence(snapshot: AbsenceSnapshot): Promise<ActionState> {
  const profile = await requireStudent();
  const parsed = snapshotSchema.safeParse(snapshot);
  if (!parsed.success) return { message: "Não foi possível desfazer." };
  const supabase = await createClient();
  const { error } = await supabase
    .from("absences")
    .upsert({ ...parsed.data, student_id: profile.id }, { onConflict: "student_id,subject_id,occurred_on" });
  if (error) return { message: "Não foi possível desfazer." };
  revalidatePath("/", "layout");
  return { ok: true, message: "Falta de volta." };
}
