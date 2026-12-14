"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { audit } from "@/lib/audit";
import { requireAdmin, requireStaff } from "@/lib/auth/guards";
import { fieldErrorsFrom, type ActionState } from "@/lib/forms";
import { runOnce } from "@/lib/idempotency";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { answerQuestion, type AnswerMode } from "@/lib/whatsapp/assistant/engine";
import { buildContext } from "@/lib/whatsapp/assistant/tools";
import { AUTOMATIONS, automationSettings, type AutomationKind } from "@/lib/whatsapp/automations";

// Toda action confere o papel de novo: Server Actions são endpoints públicos.

const PATH = "/admin/ia";

export async function setAiEnabled(enabled: boolean): Promise<ActionState> {
  const staff = await requireAdmin();
  if (typeof enabled !== "boolean") return { message: "Pedido inválido." };
  const supabase = await createClient();
  const { error } = await supabase
    .from("app_settings")
    .upsert({ key: "bot_ai_enabled", value: enabled, updated_at: new Date().toISOString() });
  if (error) return { message: "Não foi possível mudar a IA. Tente de novo." };
  await audit(staff.id, enabled ? "ai.enable" : "ai.disable", "app_settings", "bot_ai_enabled");
  revalidatePath(PATH);
  return {
    ok: true,
    message: enabled ? "IA ligada. Perguntas livres voltam a ser respondidas." : "IA desligada. O bot responde só com atalhos e o menu.",
  };
}

export type TestResult = {
  ok: boolean;
  message?: string;
  text?: string;
  mode?: AnswerMode | "menu";
  provider?: string;
  tools?: string[];
  rejected?: string[];
  ms?: number;
};

/**
 * "Testar a IA": responde como se você tivesse escrito no privado do bot,
 * com o seu grupo prático. Nada é enviado ao WhatsApp.
 */
export async function testAssistant(question: string): Promise<TestResult> {
  const staff = await requireStaff();
  const q = typeof question === "string" ? question.trim() : "";
  if (q.length < 2 || q.length > 800) return { ok: false, message: "Escreva uma pergunta de até 800 caracteres." };

  const db = createServiceClient();
  const { data: semester } = await db.from("semesters").select("id").eq("is_active", true).maybeSingle();
  let groupId: string | null = null;
  let groupName: string | null = null;
  if (semester) {
    const { data: member } = await db
      .from("semester_members")
      .select("practical_group_id, practical_groups(name)")
      .eq("semester_id", semester.id)
      .eq("student_id", staff.id)
      .maybeSingle();
    groupId = member?.practical_group_id ?? null;
    groupName = member?.practical_groups?.name ?? null;
  }
  const ctx = await buildContext(db, {
    semesterId: semester?.id ?? null,
    studentId: staff.id,
    practicalGroupId: groupId,
    practicalGroupName: groupName,
    allGroups: false,
    isPrivate: true,
  });

  const started = Date.now();
  try {
    const answer = await answerQuestion(ctx, q, { useAi: true });
    const ms = Date.now() - started;
    await logTest(db, staff.id, q, answer ? `[${answer.mode} | ${answer.provider ?? "-"} | ${answer.tools.join(",") || "-"} | ${ms} ms${answer.rejected?.length ? ` | barrado: ${answer.rejected.join(",")}` : ""}]\n${answer.text}` : `[menu | ${ms} ms]`);
    if (!answer) {
      return {
        ok: true,
        mode: "menu",
        ms,
        text: "(Sem IA disponível: no WhatsApp o bot mostraria o menu. Confira as chaves GEMINI_API_KEY/GROQ_API_KEY/NVIDIA_API_KEY na Vercel.)",
      };
    }
    return { ok: true, text: answer.text, mode: answer.mode, provider: answer.provider, tools: answer.tools, rejected: answer.rejected, ms };
  } catch (e) {
    console.error("[ia] teste falhou:", e instanceof Error ? e.message : e);
    return { ok: false, message: "A IA deu erro neste teste. Tente de novo em instantes." };
  }
}

/**
 * Guarda o teste (pergunta e resposta da representação, sem dado de aluno) para
 * dar para revisar depois o que a IA errou. kind 'test' não conta nos tetos.
 */
async function logTest(db: ReturnType<typeof createServiceClient>, staffId: string, question: string, answer: string) {
  const phone = `teste-painel`;
  const { error } = await db.from("bot_messages").insert([
    { phone, student_id: staffId, direction: "in", kind: "test", body: question.slice(0, 2000) },
    { phone, student_id: staffId, direction: "out", kind: "test", body: answer.slice(0, 2000) },
  ]);
  if (error) console.warn("[ia] teste não registrado:", error.message);
  console.info(`[ia] teste do painel: ${answer.split("\n")[0]}`);
}

// ---------------------------------------------------------------------------
// Perguntas frequentes (kb_documents source_type 'faq')
// ---------------------------------------------------------------------------

const faqSchema = z.object({
  id: z
    .string()
    .transform((v) => (v === "" ? null : v))
    .pipe(z.uuid().nullable()),
  title: z.string().trim().min(5, "Escreva a pergunta (mínimo de 5 letras).").max(200, "Máximo de 200 caracteres."),
  content: z.string().trim().min(5, "Escreva a resposta.").max(3000, "Máximo de 3000 caracteres."),
  url: z
    .string()
    .trim()
    .transform((v) => (v === "" ? null : v))
    .pipe(z.url("Link inválido. Comece com https://").nullable()),
});

export async function saveFaq(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const staff = await requireStaff();
  return runOnce(`faq:${staff.id}`, formData, async () => {
    const str = (k: string) => {
      const v = formData.get(k);
      return typeof v === "string" ? v : "";
    };
    const parsed = faqSchema.safeParse({ id: str("id"), title: str("title"), content: str("content"), url: str("url") });
    if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), message: "Revise os campos marcados." };
    const { id, ...values } = parsed.data;

    const supabase = await createClient();
    const { data, error } = id
      ? await supabase.from("kb_documents").update(values).eq("id", id).eq("source_type", "faq").select("id").maybeSingle()
      : await supabase
          .from("kb_documents")
          .insert({ ...values, source_type: "faq", semester_id: null, is_active: true })
          .select("id")
          .single();
    if (error || !data) return { message: "Não foi possível salvar. Tente de novo." };

    // Um trecho só: pergunta + resposta (a busca acha pelas palavras de qualquer uma).
    await supabase.from("kb_chunks").delete().eq("document_id", data.id);
    const { error: chunkError } = await supabase
      .from("kb_chunks")
      .insert({ document_id: data.id, chunk_index: 0, content: `${values.title}\n${values.content}` });
    if (chunkError) return { message: "Salvou, mas a IA ainda não consegue achar esta resposta. Salve de novo." };

    await audit(staff.id, id ? "faq.update" : "faq.create", "kb_documents", data.id);
    revalidatePath(PATH);
    return { ok: true, message: id ? "Resposta atualizada. A IA já usa a versão nova." : "Pronto. A IA já sabe responder isso." };
  });
}

export async function deleteFaq(faqId: string): Promise<ActionState> {
  const staff = await requireStaff();
  const id = z.uuid().safeParse(faqId);
  if (!id.success) return { message: "Pergunta inválida." };
  const supabase = await createClient();
  const { data, error } = await supabase.from("kb_documents").delete().eq("id", id.data).eq("source_type", "faq").select("id");
  if (error || !data?.length) return { message: "Essa pergunta já foi apagada." };
  await audit(staff.id, "faq.delete", "kb_documents", id.data);
  revalidatePath(PATH);
  return { ok: true, message: "Pergunta apagada. A IA não usa mais essa resposta." };
}

// ---------------------------------------------------------------------------
// Disparos automáticos (app_settings.bot_automations)
// ---------------------------------------------------------------------------

export async function setAutomation(kind: string, enabled: boolean): Promise<ActionState> {
  const staff = await requireAdmin();
  if (!(kind in AUTOMATIONS) || typeof enabled !== "boolean") return { message: "Pedido inválido." };
  const supabase = await createClient();
  const current = await automationSettings(supabase);
  const next = { ...current, [kind]: enabled };
  const { error } = await supabase.from("app_settings").upsert({ key: "bot_automations", value: next, updated_at: new Date().toISOString() });
  if (error) return { message: "Não foi possível mudar. Tente de novo." };
  await audit(staff.id, enabled ? "automation.enable" : "automation.disable", "app_settings", kind);
  revalidatePath(PATH);
  const label = AUTOMATIONS[kind as AutomationKind].label;
  return { ok: true, message: enabled ? `${label}: ligado.` : `${label}: desligado.` };
}
