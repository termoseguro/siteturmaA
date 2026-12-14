"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireStaff, requireStudent } from "@/lib/auth/guards";
import { fieldErrorsFrom, type ActionState } from "@/lib/forms";
import { parseMoney } from "@/lib/funds";
import { runOnce } from "@/lib/idempotency";
import { normalizePixKey } from "@/lib/pix";
import { getActiveSemester } from "@/lib/semesters";
import { createClient } from "@/lib/supabase/server";

// Vaquinhas: só a representação cria, confirma pagamentos e lança gastos.
// O aluno entra, avisa que pagou (com comprovante opcional) e acompanha a prestação de contas.
// Regras de dinheiro também estão no banco (guards + histórico em fund_events).

export type SaveFundResult = ActionState & { id?: string };

const optional = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Máximo de ${max} caracteres.`)
    .transform((v) => (v === "" ? null : v));

const moneyField = z
  .string()
  .transform(parseMoney)
  .refine((v) => v === null || (Number.isFinite(v) && v > 0 && v < 1_000_000_000), "Valor inválido.");

const fundSchema = z.object({
  id: z
    .string()
    .transform((v) => (v === "" ? null : v))
    .pipe(z.uuid().nullable()),
  title: z.string().trim().min(3, "Dê um nome à vaquinha.").max(100, "Máximo de 100 caracteres."),
  description: optional(2000),
  amount_per_person: moneyField,
  currency: z.enum(["BRL", "PYG", "USD"]),
  goal: moneyField,
  pix_key: optional(77),
  pix_name: optional(60),
  pix_city: optional(40),
  other_payment: optional(300),
  deadline: z
    .string()
    .transform((v) => (v === "" ? null : v))
    .refine((v) => v === null || !Number.isNaN(Date.parse(v)), "Data inválida."),
});

function refresh() {
  revalidatePath("/", "layout");
}

export async function saveFund(_prev: ActionState, formData: FormData): Promise<SaveFundResult> {
  const profile = await requireStaff();
  return runOnce(`fund:${profile.id}`, formData, async () => {
    const str = (k: string) => {
      const v = formData.get(k);
      return typeof v === "string" ? v : "";
    };
    const parsed = fundSchema.safeParse({
      id: str("id"),
      title: str("title"),
      description: str("description"),
      amount_per_person: str("amount_per_person"),
      currency: str("currency") || "BRL",
      goal: str("goal"),
      pix_key: str("pix_key"),
      pix_name: str("pix_name"),
      pix_city: str("pix_city"),
      other_payment: str("other_payment"),
      deadline: str("deadline"),
    });
    if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), message: "Revise os campos marcados." };
    const { id, deadline, ...v } = parsed.data;

    let pixKey: string | null = null;
    if (v.pix_key) {
      if (v.currency !== "BRL") {
        return { fieldErrors: { pix_key: "Pix só funciona em reais." }, message: "Pix só funciona em reais." };
      }
      pixKey = normalizePixKey(v.pix_key);
      if (!pixKey) {
        return {
          fieldErrors: { pix_key: "Chave inválida. Use a aleatória, e-mail, CPF/CNPJ ou celular com +55." },
          message: "Revise a chave Pix.",
        };
      }
      if (!v.pix_name) return { fieldErrors: { pix_name: "Nome de quem recebe." }, message: "Informe quem recebe o Pix." };
    }
    if (!pixKey && !v.other_payment) {
      return { fieldErrors: { other_payment: "Diga como pagar (ou informe uma chave Pix)." }, message: "Como a turma vai pagar?" };
    }
    const deadlineIso = deadline ? new Date(`${deadline}T23:59:00-03:00`).toISOString() : null;
    const values = {
      ...v,
      pix_key: pixKey,
      pix_name: pixKey ? v.pix_name : null,
      pix_city: pixKey ? v.pix_city : null,
      deadline: deadlineIso,
      // Centavos de identificação: só com valor fixo e fora do guarani (que não tem centavos).
      unique_cents: formData.get("unique_cents") === "on" && v.amount_per_person !== null && v.currency !== "PYG",
    };

    const supabase = await createClient();
    if (id) {
      const { data, error } = await supabase.from("funds").update(values).eq("id", id).select("id");
      if (error) {
        if (error.message.includes("moeda")) return { message: "Não dá para trocar a moeda depois de pagamentos confirmados." };
        return { message: "Não foi possível salvar a vaquinha." };
      }
      if (!data?.length) return { message: "Vaquinha não encontrada." };
      refresh();
      return { ok: true, id, message: "Vaquinha atualizada." };
    }
    const semester = await getActiveSemester();
    if (!semester) return { message: "Nenhum semestre ativo." };
    const { data, error } = await supabase
      .from("funds")
      .insert({ ...values, organizer_id: profile.id, semester_id: semester.id })
      .select("id")
      .single();
    if (error) return { message: "Não foi possível criar a vaquinha." };
    refresh();
    return { ok: true, id: data.id, message: "Vaquinha aberta. Mande o link no grupo!" };
  });
}

export async function setFundStatus(fundId: string, status: "open" | "closed" | "canceled", note?: string): Promise<ActionState> {
  await requireStaff();
  const id = z.uuid().safeParse(fundId);
  const closedNote = z.string().trim().max(1000).optional().safeParse(note);
  if (!id.success || !closedNote.success || !["open", "closed", "canceled"].includes(status)) return { message: "Pedido inválido." };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("funds")
    .update({ status, closed_note: status === "open" ? null : closedNote.data || null })
    .eq("id", id.data)
    .select("id");
  if (error || !data?.length) return { message: "Não foi possível atualizar a vaquinha." };
  refresh();
  return {
    ok: true,
    message: status === "open" ? "Vaquinha reaberta." : status === "closed" ? "Vaquinha encerrada. A prestação de contas fica disponível para a turma." : "Vaquinha cancelada.",
  };
}

export async function deleteFund(fundId: string): Promise<ActionState> {
  await requireStaff();
  const id = z.uuid().safeParse(fundId);
  if (!id.success) return { message: "Vaquinha inválida." };
  const supabase = await createClient();
  const { data, error } = await supabase.from("funds").delete().eq("id", id.data).select("id");
  if (error) {
    if (error.message.includes("confirmado")) return { message: "Já há pagamento confirmado: encerre ou cancele em vez de apagar." };
    return { message: "Não foi possível excluir." };
  }
  if (!data?.length) return { message: "Vaquinha não encontrada." };
  refresh();
  return { ok: true, message: "Vaquinha excluída." };
}

function dbMessage(message: string, fallback: string): string {
  if (message.includes("encerrad")) return "Esta vaquinha já foi encerrada.";
  if (message.includes("Prazo")) return "O prazo para entrar já passou. Fale com a representação.";
  if (message.includes("confirmado")) return "Seu pagamento já foi confirmado. Para mudar algo, fale com a representação.";
  if (message.includes("Informe")) return "Informe o valor pago.";
  return fallback;
}

// ----- Aluno -----------------------------------------------------------------

export async function joinFund(fundId: string): Promise<ActionState> {
  const profile = await requireStudent();
  const id = z.uuid().safeParse(fundId);
  if (!id.success) return { message: "Vaquinha inválida." };
  const supabase = await createClient();
  const { error } = await supabase.from("fund_participants").insert({ fund_id: id.data, student_id: profile.id });
  if (error && error.code !== "23505") return { message: dbMessage(error.message, "Não foi possível entrar.") };
  refresh();
  return { ok: true, message: "Você entrou na vaquinha. Agora é só pagar e avisar aqui." };
}

const reportSchema = z.object({
  fund_id: z.uuid(),
  amount: moneyField,
  method: z.enum(["pix", "outro"]),
  proof_path: z
    .string()
    .transform((v) => (v === "" ? null : v))
    .nullable(),
  note: optional(200),
});

export async function reportPayment(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const profile = await requireStudent();
  return runOnce(`fund-report:${profile.id}`, formData, async () => {
    const parsed = reportSchema.safeParse({
      fund_id: formData.get("fund_id") ?? "",
      amount: formData.get("amount") ?? "",
      method: formData.get("method") ?? "pix",
      proof_path: formData.get("photo_path") ?? "",
      note: formData.get("note") ?? "",
    });
    if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), message: "Revise os campos." };
    const { fund_id, proof_path, ...rest } = parsed.data;
    if (proof_path && !proof_path.startsWith(`${fund_id}/${profile.id}/`)) return { message: "Comprovante inválido." };

    const supabase = await createClient();
    const { data: fund } = await supabase.from("funds").select("amount_per_person").eq("id", fund_id).maybeSingle();
    if (!fund) return { message: "Vaquinha não encontrada." };
    if (fund.amount_per_person === null && !rest.amount) {
      return { fieldErrors: { amount: "Quanto você pagou?" }, message: "Informe o valor." };
    }
    const { data: current } = await supabase
      .from("fund_participants")
      .select("proof_path")
      .eq("fund_id", fund_id)
      .eq("student_id", profile.id)
      .maybeSingle();
    const row = {
      ...rest,
      status: "reported" as const,
      proof_path: proof_path ?? current?.proof_path ?? null,
    };
    const { error } = current
      ? await supabase.from("fund_participants").update(row).eq("fund_id", fund_id).eq("student_id", profile.id)
      : await supabase.from("fund_participants").insert({ ...row, fund_id, student_id: profile.id });
    if (error) return { message: dbMessage(error.message, "Não foi possível registrar.") };
    if (proof_path && current?.proof_path && current.proof_path !== proof_path) {
      await supabase.storage.from("funds").remove([current.proof_path]);
    }
    refresh();
    return { ok: true, message: "Aviso enviado. Quando a representação conferir, seu nome fica como pago." };
  });
}

/** Desfaz o "já paguei" (antes da confirmação) ou sai da vaquinha. */
export async function undoReport(fundId: string, leave = false): Promise<ActionState> {
  const profile = await requireStudent();
  const id = z.uuid().safeParse(fundId);
  if (!id.success) return { message: "Vaquinha inválida." };
  const supabase = await createClient();
  const { data: current } = await supabase
    .from("fund_participants")
    .select("proof_path, status")
    .eq("fund_id", id.data)
    .eq("student_id", profile.id)
    .maybeSingle();
  if (!current) return { message: "Você não está nesta vaquinha." };
  if (current.status === "confirmed") return { message: "Pagamento já confirmado. Fale com a representação." };
  const { error } = leave
    ? await supabase.from("fund_participants").delete().eq("fund_id", id.data).eq("student_id", profile.id)
    : await supabase.from("fund_participants").update({ status: "joined" }).eq("fund_id", id.data).eq("student_id", profile.id);
  if (error) return { message: dbMessage(error.message, "Não foi possível desfazer.") };
  if (current.proof_path) await supabase.storage.from("funds").remove([current.proof_path]);
  refresh();
  return { ok: true, message: leave ? "Você saiu da vaquinha." : "Aviso apagado. Você continua na vaquinha." };
}

// ----- Representação: pagamentos e gastos ------------------------------------

const confirmSchema = z.object({
  fundId: z.uuid(),
  studentId: z.uuid(),
  amount: z.number().positive().lt(1_000_000_000).nullable(),
});

/** Confirma (ou registra direto, para quem pagou em dinheiro) o pagamento de um aluno. */
export async function confirmPayment(fundId: string, studentId: string, amount: number | null = null): Promise<ActionState> {
  await requireStaff();
  const parsed = confirmSchema.safeParse({ fundId, studentId, amount });
  if (!parsed.success) return { message: "Pedido inválido." };
  const supabase = await createClient();
  const { data: current } = await supabase
    .from("fund_participants")
    .select("status, amount")
    .eq("fund_id", parsed.data.fundId)
    .eq("student_id", parsed.data.studentId)
    .maybeSingle();
  const value = parsed.data.amount ?? current?.amount ?? null;
  const { error } = current
    ? await supabase
        .from("fund_participants")
        .update({ status: "confirmed", ...(value ? { amount: value } : {}) })
        .eq("fund_id", parsed.data.fundId)
        .eq("student_id", parsed.data.studentId)
    : await supabase.from("fund_participants").insert({
        fund_id: parsed.data.fundId,
        student_id: parsed.data.studentId,
        status: "confirmed",
        method: "outro",
        amount: value,
      });
  if (error) return { message: dbMessage(error.message, "Não foi possível confirmar.") };
  refresh();
  return { ok: true, message: "Pagamento confirmado." };
}

export async function unconfirmPayment(fundId: string, studentId: string): Promise<ActionState> {
  await requireStaff();
  const parsed = confirmSchema.omit({ amount: true }).safeParse({ fundId, studentId });
  if (!parsed.success) return { message: "Pedido inválido." };
  const supabase = await createClient();
  const { data: current } = await supabase
    .from("fund_participants")
    .select("reported_at")
    .eq("fund_id", parsed.data.fundId)
    .eq("student_id", parsed.data.studentId)
    .maybeSingle();
  if (!current) return { message: "Pessoa não encontrada." };
  const { error } = await supabase
    .from("fund_participants")
    .update({ status: current.reported_at ? "reported" : "joined" })
    .eq("fund_id", parsed.data.fundId)
    .eq("student_id", parsed.data.studentId);
  if (error) return { message: "Não foi possível desfazer." };
  refresh();
  return { ok: true, message: "Confirmação desfeita (fica registrado no histórico)." };
}

export async function removeParticipant(fundId: string, studentId: string): Promise<ActionState> {
  await requireStaff();
  const parsed = confirmSchema.omit({ amount: true }).safeParse({ fundId, studentId });
  if (!parsed.success) return { message: "Pedido inválido." };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("fund_participants")
    .delete()
    .eq("fund_id", parsed.data.fundId)
    .eq("student_id", parsed.data.studentId)
    .select("proof_path");
  if (error || !data?.length) return { message: "Não foi possível tirar da lista (pagamento confirmado precisa ser desfeito antes)." };
  if (data[0].proof_path) await supabase.storage.from("funds").remove([data[0].proof_path]);
  refresh();
  return { ok: true, message: "Pessoa tirada da lista." };
}

const expenseSchema = z.object({
  fund_id: z.uuid(),
  description: z.string().trim().min(2, "O que foi comprado?").max(200, "Máximo de 200 caracteres."),
  amount: moneyField.refine((v) => v !== null, "Informe o valor."),
  spent_on: z
    .string()
    .transform((v) => (v === "" ? null : v))
    .refine((v) => v === null || /^\d{4}-\d{2}-\d{2}$/.test(v), "Data inválida."),
  receipt_path: z
    .string()
    .transform((v) => (v === "" ? null : v))
    .nullable(),
});

export async function addExpense(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const profile = await requireStaff();
  return runOnce(`fund-expense:${profile.id}`, formData, async () => {
    const parsed = expenseSchema.safeParse({
      fund_id: formData.get("fund_id") ?? "",
      description: formData.get("description") ?? "",
      amount: formData.get("amount") ?? "",
      spent_on: formData.get("spent_on") ?? "",
      receipt_path: formData.get("photo_path") ?? "",
    });
    if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), message: "Revise o gasto." };
    const { fund_id, receipt_path, spent_on, amount, description } = parsed.data;
    if (receipt_path && !receipt_path.startsWith(`${fund_id}/expenses/`)) return { message: "Nota inválida." };
    const supabase = await createClient();
    const { error } = await supabase.from("fund_expenses").insert({
      fund_id,
      description,
      amount: amount!,
      receipt_path,
      ...(spent_on ? { spent_on } : {}),
      created_by: profile.id,
    });
    if (error) return { message: "Não foi possível lançar o gasto." };
    refresh();
    return { ok: true, message: "Gasto lançado na prestação de contas." };
  });
}

export async function deleteExpense(expenseId: string): Promise<ActionState> {
  await requireStaff();
  const id = z.uuid().safeParse(expenseId);
  if (!id.success) return { message: "Gasto inválido." };
  const supabase = await createClient();
  const { data, error } = await supabase.from("fund_expenses").delete().eq("id", id.data).select("receipt_path");
  if (error || !data?.length) return { message: "Não foi possível apagar." };
  if (data[0].receipt_path) await supabase.storage.from("funds").remove([data[0].receipt_path]);
  refresh();
  return { ok: true, message: "Gasto apagado (fica registrado no histórico)." };
}
