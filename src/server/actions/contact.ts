"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { audit } from "@/lib/audit";
import { requireStaff, requireStudent } from "@/lib/auth/guards";
import { FEEDBACK_CATEGORIES, QUESTION_TOPICS } from "@/lib/contact";
import { fieldErrorsFrom, type ActionState } from "@/lib/forms";
import { runOnce } from "@/lib/idempotency";
import { getActiveSemester } from "@/lib/semesters";
import { stripPersonalData } from "@/lib/ai/sanitize";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { enqueueReply } from "@/lib/whatsapp/outbox";

// Contato com a representação. Perguntas são identificadas (o aluno vê a resposta);
// a ouvidoria é anônima: feedback_tickets não tem coluna de autor e a hora é truncada.
// Nada daqui vai para IA, exceto quando a representação marca "ensinar a IA" numa
// resposta: aí pergunta + resposta (sem dados pessoais) viram pergunta frequente.

const questionSchema = z.object({
  topic: z.enum(QUESTION_TOPICS, "Escolha o assunto."),
  question: z.string().trim().min(10, "Escreva pelo menos 10 caracteres.").max(2000, "Máximo de 2000 caracteres."),
});

export async function sendQuestion(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const profile = await requireStudent();
  return runOnce(`question:${profile.id}`, formData, async () => {
    const parsed = questionSchema.safeParse({ topic: formData.get("topic") ?? "", question: formData.get("question") ?? "" });
    if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), message: "Revise a mensagem." };
    const supabase = await createClient();
    const { error } = await supabase.from("delegate_questions").insert({
      student_id: profile.id,
      source: "portal",
      topic: parsed.data.topic,
      question: parsed.data.question,
    });
    if (error) {
      if (error.message.includes("Limite")) return { message: "Você mandou muitas mensagens hoje. Tente amanhã." };
      return { message: "Não foi possível enviar. Tente de novo." };
    }
    revalidatePath("/", "layout");
    return { ok: true, message: "Mensagem enviada. A resposta aparece aqui embaixo." };
  });
}

const feedbackSchema = z.object({
  category: z.enum(FEEDBACK_CATEGORIES, "Escolha a categoria."),
  body: z.string().trim().min(10, "Escreva pelo menos 10 caracteres.").max(4000, "Máximo de 4000 caracteres."),
});

export async function sendFeedback(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const profile = await requireStudent();
  return runOnce(`feedback:${profile.id}`, formData, async () => {
    const parsed = feedbackSchema.safeParse({ category: formData.get("category") ?? "", body: formData.get("body") ?? "" });
    if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), message: "Revise a mensagem." };
    const semester = await getActiveSemester();
    if (!semester) return { message: "Nenhum semestre ativo no momento." };
    const supabase = await createClient();
    // Sem .select(): o aluno não pode ler a ouvidoria (nem a própria mensagem), e assim nada liga o envio a ele.
    const { error } = await supabase
      .from("feedback_tickets")
      .insert({ semester_id: semester.id, category: parsed.data.category, body: parsed.data.body });
    if (error) {
      if (error.message.includes("Limite")) return { message: "Limite de 5 mensagens anônimas por dia atingido." };
      return { message: "Não foi possível enviar. Tente de novo." };
    }
    revalidatePath("/admin/contato");
    return { ok: true, message: "Recebido, de forma anônima. Obrigado pela confiança." };
  });
}

// ----- Representação --------------------------------------------------------

const answerSchema = z.object({
  id: z.uuid(),
  answer: z.string().trim().min(2, "Escreva a resposta.").max(4000, "Máximo de 4000 caracteres."),
  teach: z.boolean(),
});

export async function answerQuestion(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const staff = await requireStaff();
  const parsed = answerSchema.safeParse({
    id: formData.get("id") ?? "",
    answer: formData.get("answer") ?? "",
    teach: formData.get("teach") === "on",
  });
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), message: "Revise a resposta." };
  const supabase = await createClient();
  const { data: before } = await supabase
    .from("delegate_questions")
    .select("question, answer, source, student_id")
    .eq("id", parsed.data.id)
    .maybeSingle();
  if (!before) return { message: "Essa mensagem não existe mais." };
  const { error } = await supabase
    .from("delegate_questions")
    .update({
      answer: parsed.data.answer,
      status: "answered",
      answered_by: staff.id,
      answered_at: new Date().toISOString(),
      ...(parsed.data.teach ? { add_to_kb: true } : {}),
    })
    .eq("id", parsed.data.id);
  if (error) return { message: "Não foi possível salvar a resposta." };
  await audit(staff.id, "question.answer", "delegate_question", parsed.data.id);

  const notes: string[] = [];
  // Veio do WhatsApp e é a primeira resposta: volta para o aluno no privado (ele escreveu primeiro).
  if (before.source === "whatsapp" && !before.answer && before.student_id) {
    const sent = await replyOnWhatsApp(before.student_id, parsed.data.id, parsed.data.answer);
    notes.push(sent ? "Também foi para o WhatsApp do aluno." : "Não achei a conversa do aluno no WhatsApp; ele vê no portal.");
  }
  if (parsed.data.teach) {
    const ok = await teachAssistant(supabase, before.question, parsed.data.answer);
    notes.push(ok ? "A IA aprendeu a responder isso." : "Não consegui ensinar a IA; cadastre em IA da turma.");
  }

  revalidatePath("/", "layout");
  return { ok: true, message: ["Resposta enviada. O aluno vê na página de contato.", ...notes].join(" ") };
}

/** Manda a resposta no privado de quem perguntou pelo bot (a conversa mais recente dele). */
async function replyOnWhatsApp(studentId: string, questionId: string, answer: string): Promise<boolean> {
  const db = createServiceClient();
  const { data: session } = await db
    .from("bot_sessions")
    .select("phone")
    .eq("student_id", studentId)
    .order("last_message_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!session?.phone) return false;
  const message = `*Resposta da representação* (protocolo ${questionId.slice(0, 6).toUpperCase()})\n\n${answer}`;
  return enqueueReply(db, session.phone, message, `question:${questionId}`);
}

/** Pergunta + resposta viram pergunta frequente da IA (sem telefone, e-mail ou nascimento). */
async function teachAssistant(supabase: Awaited<ReturnType<typeof createClient>>, question: string, answer: string): Promise<boolean> {
  const title = stripPersonalData(question).replace(/\s+/g, " ").trim().slice(0, 200);
  const content = stripPersonalData(answer).trim().slice(0, 3000);
  if (title.length < 5 || content.length < 2) return false;
  const { data, error } = await supabase
    .from("kb_documents")
    .insert({ source_type: "faq", title, content, semester_id: null, is_active: true })
    .select("id")
    .single();
  if (error || !data) return false;
  const { error: chunkError } = await supabase.from("kb_chunks").insert({ document_id: data.id, chunk_index: 0, content: `${title}\n${content}` });
  return !chunkError;
}

export async function closeQuestion(questionId: string): Promise<ActionState> {
  const staff = await requireStaff();
  const id = z.uuid().safeParse(questionId);
  if (!id.success) return { message: "Mensagem inválida." };
  const supabase = await createClient();
  const { error } = await supabase.from("delegate_questions").update({ status: "closed" }).eq("id", id.data);
  if (error) return { message: "Não foi possível arquivar." };
  await audit(staff.id, "question.close", "delegate_question", id.data);
  revalidatePath("/admin/contato");
  return { ok: true, message: "Mensagem arquivada." };
}

const feedbackUpdateSchema = z.object({
  id: z.uuid(),
  status: z.enum(["new", "triaged", "dismissed"]),
  staff_notes: z
    .string()
    .trim()
    .max(2000, "Máximo de 2000 caracteres.")
    .transform((v) => (v === "" ? null : v)),
});

export async function updateFeedback(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const staff = await requireStaff();
  const parsed = feedbackUpdateSchema.safeParse({
    id: formData.get("id") ?? "",
    status: formData.get("status") ?? "",
    staff_notes: formData.get("staff_notes") ?? "",
  });
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), message: "Revise os campos." };
  const { id, ...values } = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.from("feedback_tickets").update(values).eq("id", id);
  if (error) return { message: "Não foi possível salvar." };
  await audit(staff.id, "feedback.update", "feedback_ticket", id, { status: values.status });
  revalidatePath("/admin/contato");
  return { ok: true, message: "Ouvidoria atualizada." };
}
