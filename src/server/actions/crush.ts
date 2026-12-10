"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireStaff, requireStudent } from "@/lib/auth/guards";
import { fieldErrorsFrom, type ActionState } from "@/lib/forms";
import { createClient } from "@/lib/supabase/server";

// Crush secreto. As regras de verdade (18+, só quem entrou, sem ver quem cutucou,
// limite diário, bloqueio) estão no banco; aqui só traduzimos os erros.

const intentSchema = z.enum(["namoro", "amizade", "tanto_faz"]);
const uuid = z.uuid();

function refresh() {
  revalidatePath("/", "layout");
}

export async function joinCrush(intent: string): Promise<ActionState> {
  const profile = await requireStudent();
  const parsed = intentSchema.safeParse(intent);
  if (!parsed.success) return { message: "Escolha o que você procura." };
  const supabase = await createClient();
  const { error } = await supabase.from("crush_profiles").insert({ student_id: profile.id, intent: parsed.data });
  if (error && error.code !== "23505") return { message: "Não deu para entrar. O crush secreto é só para maiores de 18." };
  refresh();
  return { ok: true, message: "Você entrou. Só quem também entrou vê você aqui." };
}

export async function setCrushIntent(intent: string): Promise<ActionState> {
  const profile = await requireStudent();
  const parsed = intentSchema.safeParse(intent);
  if (!parsed.success) return { message: "Opção inválida." };
  const supabase = await createClient();
  const { error } = await supabase.from("crush_profiles").update({ intent: parsed.data }).eq("student_id", profile.id);
  if (error) return { message: "Não foi possível salvar." };
  refresh();
  return { ok: true, message: "Salvo." };
}

export async function leaveCrush(): Promise<ActionState> {
  const profile = await requireStudent();
  const supabase = await createClient();
  const { error } = await supabase.from("crush_profiles").delete().eq("student_id", profile.id);
  if (error) return { message: "Não foi possível sair." };
  refresh();
  return { ok: true, message: "Você saiu. Suas cutucadas e matches foram apagados." };
}

export async function poke(targetId: string): Promise<ActionState & { match?: boolean }> {
  const profile = await requireStudent();
  const id = uuid.safeParse(targetId);
  if (!id.success || id.data === profile.id) return { message: "Pessoa inválida." };
  const supabase = await createClient();
  const { error } = await supabase.from("crush_pokes").insert({ from_id: profile.id, to_id: id.data });
  if (error) {
    if (error.code === "23505") return { ok: true, message: "Você já cutucou." };
    if (error.message.includes("Limite")) return { message: "Você chegou ao limite de 10 cutucadas por hoje. Volte amanhã!" };
    return { message: "Essa pessoa não está mais disponível." };
  }
  const { data: matches } = await supabase.rpc("crush_matches");
  const match = (matches ?? []).some((m) => m.student_id === id.data);
  refresh();
  return match ? { ok: true, match: true, message: "Deu match! Vocês dois se cutucaram." } : { ok: true, message: "Cutucada enviada em segredo." };
}

export async function blockCrush(targetId: string): Promise<ActionState> {
  const profile = await requireStudent();
  const id = uuid.safeParse(targetId);
  if (!id.success || id.data === profile.id) return { message: "Pessoa inválida." };
  const supabase = await createClient();
  const { error } = await supabase.from("crush_blocks").insert({ blocker_id: profile.id, blocked_id: id.data });
  if (error && error.code !== "23505") return { message: "Não foi possível bloquear." };
  refresh();
  return { ok: true, message: "Bloqueado. Vocês não se veem mais aqui." };
}

const reportSchema = z.object({
  reported_id: z.uuid(),
  reason: z.string().trim().min(3, "Conte em poucas palavras o que aconteceu.").max(500, "Máximo de 500 caracteres."),
});

export async function reportCrush(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const profile = await requireStudent();
  const parsed = reportSchema.safeParse({ reported_id: formData.get("reported_id") ?? "", reason: formData.get("reason") ?? "" });
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), message: "Revise a denúncia." };
  if (parsed.data.reported_id === profile.id) return { message: "Pessoa inválida." };
  const supabase = await createClient();
  const { error } = await supabase.from("crush_reports").insert({ ...parsed.data, reporter_id: profile.id });
  if (error && error.code !== "23505") return { message: "Não foi possível enviar a denúncia." };
  refresh();
  return { ok: true, message: "Denúncia enviada à representação. Essa pessoa foi bloqueada para você." };
}

// ----- Representação ----------------------------------------------------------

export async function reviewCrushReports(reportedId: string, reactivate: boolean): Promise<ActionState> {
  await requireStaff();
  const id = uuid.safeParse(reportedId);
  if (!id.success) return { message: "Pessoa inválida." };
  const supabase = await createClient();
  const { error } = await supabase.from("crush_reports").update({ status: "reviewed" }).eq("reported_id", id.data).eq("status", "new");
  if (error) return { message: "Não foi possível marcar como revisado." };
  if (reactivate) {
    await supabase.from("crush_profiles").update({ suspended_at: null }).eq("student_id", id.data);
  }
  refresh();
  return { ok: true, message: reactivate ? "Revisado e reativado no crush." : "Revisado. A pessoa continua fora do crush." };
}
