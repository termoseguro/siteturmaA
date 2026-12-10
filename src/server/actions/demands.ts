"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { audit } from "@/lib/audit";
import { requireStaff, requireStudent } from "@/lib/auth/guards";
import { DEMAND_CATEGORIES, DEMAND_STATUSES } from "@/lib/demands";
import { fieldErrorsFrom, type ActionState } from "@/lib/forms";
import { runOnce } from "@/lib/idempotency";
import { getActiveSemester } from "@/lib/semesters";
import { createClient } from "@/lib/supabase/server";

// Painel de demandas. Alunos propõem (fica em triagem até a representação publicar)
// e apoiam; a representação cria, publica e atualiza o status com histórico.

const optional = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Máximo de ${max} caracteres.`)
    .transform((v) => (v === "" ? null : v));

const proposeSchema = z.object({
  title: z.string().trim().min(3, "Dê um título curto.").max(120, "Máximo de 120 caracteres."),
  description: optional(2000),
  category: z.enum(DEMAND_CATEGORIES, "Escolha a categoria."),
});

export async function proposeDemand(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const profile = await requireStudent();
  return runOnce(`demand:${profile.id}`, formData, async () => {
    const parsed = proposeSchema.safeParse({
      title: formData.get("title") ?? "",
      description: formData.get("description") ?? "",
      category: formData.get("category") ?? "",
    });
    if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), message: "Revise a proposta." };
    const semester = await getActiveSemester();
    if (!semester) return { message: "Nenhum semestre ativo." };
    const supabase = await createClient();
    const { error } = await supabase.from("demands").insert({ ...parsed.data, semester_id: semester.id, created_by: profile.id });
    if (error) {
      if (error.message.includes("Limite")) return { message: "Você já mandou 3 propostas hoje. Tente amanhã." };
      return { message: "Não foi possível enviar a proposta." };
    }
    revalidatePath("/", "layout");
    return { ok: true, message: "Proposta enviada. A representação analisa antes de publicar." };
  });
}

export async function setSupport(demandId: string, support: boolean): Promise<ActionState> {
  const profile = await requireStudent();
  const id = z.uuid().safeParse(demandId);
  if (!id.success) return { message: "Demanda inválida." };
  const supabase = await createClient();
  const { error } = support
    ? await supabase.from("demand_supports").upsert({ demand_id: id.data, student_id: profile.id }, { ignoreDuplicates: true })
    : await supabase.from("demand_supports").delete().eq("demand_id", id.data).eq("student_id", profile.id);
  if (error) return { message: "Não foi possível registrar o apoio." };
  return { ok: true };
}

// ----- Representação --------------------------------------------------------

const saveSchema = z.object({
  id: z
    .string()
    .transform((v) => (v === "" ? null : v))
    .pipe(z.uuid().nullable()),
  title: z.string().trim().min(3, "Dê um título curto.").max(120, "Máximo de 120 caracteres."),
  description: optional(2000),
  category: z.enum(DEMAND_CATEGORIES, "Escolha a categoria."),
  response: optional(2000),
  is_public: z.boolean(),
});

export async function saveDemand(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const staff = await requireStaff();
  return runOnce(`demand-save:${staff.id}`, formData, async () => {
    const parsed = saveSchema.safeParse({
      id: formData.get("id") ?? "",
      title: formData.get("title") ?? "",
      description: formData.get("description") ?? "",
      category: formData.get("category") ?? "geral",
      response: formData.get("response") ?? "",
      is_public: formData.get("is_public") === "on",
    });
    if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), message: "Revise os campos." };
    const { id, ...values } = parsed.data;
    const supabase = await createClient();
    if (id) {
      const { error } = await supabase.from("demands").update(values).eq("id", id);
      if (error) return { message: "Não foi possível salvar." };
      await audit(staff.id, "demand.update", "demand", id, { title: values.title });
    } else {
      const semester = await getActiveSemester();
      if (!semester) return { message: "Nenhum semestre ativo." };
      const { data, error } = await supabase
        .from("demands")
        .insert({ ...values, semester_id: semester.id, created_by: staff.id, origin: "representacao" })
        .select("id")
        .single();
      if (error) return { message: "Não foi possível criar a demanda." };
      await supabase.from("demand_status_history").insert({ demand_id: data.id, status: "enviado_coordenacao", changed_by: staff.id });
      await audit(staff.id, "demand.create", "demand", data.id, { title: values.title });
    }
    revalidatePath("/", "layout");
    return { ok: true, message: id ? "Demanda atualizada." : "Demanda criada." };
  });
}

const statusSchema = z.object({
  id: z.uuid(),
  status: z.enum(DEMAND_STATUSES),
  note: optional(500),
});

export async function changeDemandStatus(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const staff = await requireStaff();
  const parsed = statusSchema.safeParse({
    id: formData.get("id") ?? "",
    status: formData.get("status") ?? "",
    note: formData.get("note") ?? "",
  });
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), message: "Revise o status." };
  const supabase = await createClient();
  const { error } = await supabase.from("demands").update({ status: parsed.data.status }).eq("id", parsed.data.id);
  if (error) return { message: "Não foi possível mudar o status." };
  await supabase
    .from("demand_status_history")
    .insert({ demand_id: parsed.data.id, status: parsed.data.status, note: parsed.data.note, changed_by: staff.id });
  await audit(staff.id, "demand.status", "demand", parsed.data.id, { status: parsed.data.status });
  revalidatePath("/", "layout");
  return { ok: true, message: "Status atualizado. A turma vê na hora." };
}

export async function setDemandPublic(demandId: string, isPublic: boolean): Promise<ActionState> {
  const staff = await requireStaff();
  const id = z.uuid().safeParse(demandId);
  if (!id.success) return { message: "Demanda inválida." };
  const supabase = await createClient();
  const { data, error } = await supabase.from("demands").update({ is_public: isPublic }).eq("id", id.data).select("id");
  if (error || !data?.length) return { message: "Não foi possível atualizar." };
  if (isPublic) {
    // Primeira publicação: registra o ponto de partida do histórico, se ainda não houver.
    const { count } = await supabase.from("demand_status_history").select("id", { count: "exact", head: true }).eq("demand_id", id.data);
    if (!count) await supabase.from("demand_status_history").insert({ demand_id: id.data, status: "enviado_coordenacao", changed_by: staff.id });
  }
  await audit(staff.id, isPublic ? "demand.publish" : "demand.unpublish", "demand", id.data);
  revalidatePath("/", "layout");
  return { ok: true, message: isPublic ? "Demanda publicada para a turma." : "Demanda voltou para a triagem." };
}

export async function deleteDemand(demandId: string): Promise<ActionState> {
  const staff = await requireStaff();
  const id = z.uuid().safeParse(demandId);
  if (!id.success) return { message: "Demanda inválida." };
  const supabase = await createClient();
  const { data, error } = await supabase.from("demands").delete().eq("id", id.data).select("title");
  if (error || !data?.length) return { message: "Não foi possível excluir." };
  await audit(staff.id, "demand.delete", "demand", id.data, { title: data[0].title });
  revalidatePath("/", "layout");
  return { ok: true, message: "Demanda excluída." };
}

/** Mensagem da ouvidoria → demanda em triagem (sem autor, como a ouvidoria). */
export async function feedbackToDemand(feedbackId: string): Promise<ActionState> {
  const staff = await requireStaff();
  const id = z.uuid().safeParse(feedbackId);
  if (!id.success) return { message: "Mensagem inválida." };
  const supabase = await createClient();
  const { data: fb } = await supabase.from("feedback_tickets").select("semester_id, category, body, demand_id").eq("id", id.data).maybeSingle();
  if (!fb) return { message: "Mensagem não encontrada." };
  if (fb.demand_id) return { ok: true, message: "Essa mensagem já virou demanda." };
  const title = fb.body.replace(/\s+/g, " ").trim().slice(0, 80);
  const { data, error } = await supabase
    .from("demands")
    .insert({
      semester_id: fb.semester_id,
      title: title.length >= 3 ? title : "Demanda da ouvidoria",
      description: fb.body.slice(0, 2000),
      category: "geral",
      origin: "ouvidoria",
      is_public: false,
      created_by: null,
    })
    .select("id")
    .single();
  if (error) return { message: "Não foi possível criar a demanda." };
  await supabase.from("feedback_tickets").update({ status: "converted", demand_id: data.id }).eq("id", id.data);
  await audit(staff.id, "feedback.convert", "feedback_ticket", id.data, { demand_id: data.id });
  revalidatePath("/admin", "layout");
  return { ok: true, message: "Virou demanda em triagem. Edite o título e publique em Demandas." };
}
