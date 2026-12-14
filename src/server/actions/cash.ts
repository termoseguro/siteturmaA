"use server";

import { createHash, randomUUID } from "node:crypto";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { CASH_CATEGORIES } from "@/lib/cash";
import { requireStaff } from "@/lib/auth/guards";
import { fieldErrorsFrom, type ActionState } from "@/lib/forms";
import { parseMoney } from "@/lib/funds";
import { runOnce } from "@/lib/idempotency";
import { parseStatement } from "@/lib/statement";
import { createClient } from "@/lib/supabase/server";

// Prestação de contas: caixa da turma e conferência do extrato do banco.
// Só a representação lança. Lançamento não se apaga: anula-se com motivo (fica visível).
// O extrato (com nomes de quem pagou) fica só com a representação e nunca vai para IA.

function refresh() {
  revalidatePath("/", "layout");
}

const categories = CASH_CATEGORIES.map((c) => c.value) as [string, ...string[]];

const entrySchema = z.object({
  direction: z.enum(["in", "out"]),
  description: z.string().trim().min(2, "Descreva a movimentação.").max(200, "Máximo de 200 caracteres."),
  amount: z
    .string()
    .transform(parseMoney)
    .refine((v) => v !== null && Number.isFinite(v) && v > 0 && v < 1_000_000_000, "Informe o valor."),
  currency: z.enum(["BRL", "PYG", "USD"]),
  category: z.enum(categories),
  occurred_on: z
    .string()
    .transform((v) => (v === "" ? null : v))
    .refine((v) => v === null || /^\d{4}-\d{2}-\d{2}$/.test(v), "Data inválida."),
  receipt_path: z
    .string()
    .transform((v) => (v === "" ? null : v))
    .nullable(),
  fund_id: z
    .string()
    .transform((v) => (v === "" ? null : v))
    .pipe(z.uuid().nullable()),
  statement_line_id: z
    .string()
    .transform((v) => (v === "" ? null : v))
    .pipe(z.uuid().nullable()),
});

/** Lança uma entrada ou saída no caixa (opcionalmente a partir de uma linha do extrato). */
export async function addCashEntry(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const profile = await requireStaff();
  return runOnce(`cash-entry:${profile.id}`, formData, async () => {
    const str = (k: string) => {
      const v = formData.get(k);
      return typeof v === "string" ? v : "";
    };
    const parsed = entrySchema.safeParse({
      direction: str("direction"),
      description: str("description"),
      amount: str("amount"),
      currency: str("currency") || "BRL",
      category: str("category") || "outro",
      occurred_on: str("occurred_on"),
      receipt_path: str("photo_path"),
      fund_id: str("fund_id"),
      statement_line_id: str("statement_line_id"),
    });
    if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), message: "Revise os campos marcados." };
    const { occurred_on, amount, receipt_path, statement_line_id, ...v } = parsed.data;
    if (receipt_path && !receipt_path.startsWith("caixa/expenses/")) return { message: "Comprovante inválido." };

    const supabase = await createClient();
    if (statement_line_id) {
      const { data: line } = await supabase.from("bank_statement_lines").select("status").eq("id", statement_line_id).maybeSingle();
      if (!line || line.status !== "pending") return { message: "Essa linha do extrato já foi resolvida." };
    }
    const { error } = await supabase.from("cash_entries").insert({
      ...v,
      amount: amount!,
      receipt_path,
      statement_line_id,
      created_by: profile.id,
      ...(occurred_on ? { occurred_on } : {}),
    });
    if (error) return { message: "Não foi possível lançar. Confira sua internet e tente de novo." };
    if (statement_line_id) {
      await supabase
        .from("bank_statement_lines")
        .update({ status: "booked", resolved_by: profile.id, resolved_at: new Date().toISOString() })
        .eq("id", statement_line_id);
    }
    refresh();
    return { ok: true, message: "Lançado na prestação de contas." };
  });
}

/** Anula um lançamento. Ele continua aparecendo riscado, com o motivo. */
export async function voidCashEntry(entryId: string, reason: string): Promise<ActionState> {
  await requireStaff();
  const id = z.uuid().safeParse(entryId);
  const why = z.string().trim().min(3).max(300).safeParse(reason);
  if (!id.success) return { message: "Lançamento inválido." };
  if (!why.success) return { message: "Diga em poucas palavras por que está anulando." };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("cash_entries")
    .update({ void_reason: why.data })
    .eq("id", id.data)
    .is("voided_at", null)
    .select("statement_line_id");
  if (error || !data?.length) return { message: "Não foi possível anular." };
  // A linha do extrato volta para a fila de conferência.
  if (data[0].statement_line_id) {
    await supabase
      .from("bank_statement_lines")
      .update({ status: "pending", resolved_by: null, resolved_at: null })
      .eq("id", data[0].statement_line_id);
  }
  refresh();
  return { ok: true, message: "Lançamento anulado. Ele continua visível, riscado, com o motivo." };
}

// ----- Extrato ----------------------------------------------------------------

const MAX_FILE = 2 * 1024 * 1024;

/** Importa CSV ou OFX de qualquer banco. Linhas repetidas (já importadas) são ignoradas. */
export async function importStatement(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const profile = await requireStaff();
  return runOnce(`statement:${profile.id}`, formData, async () => {
    const file = formData.get("file");
    if (!(file instanceof File) || file.size === 0) return { fieldErrors: { file: "Escolha o arquivo do extrato." }, message: "Escolha o arquivo." };
    if (file.size > MAX_FILE) return { fieldErrors: { file: "Arquivo grande demais (máximo 2 MB)." }, message: "Arquivo grande demais." };

    const buf = Buffer.from(await file.arrayBuffer());
    // Bancos brasileiros ainda exportam em Latin-1; se o UTF-8 vier quebrado, relê.
    let text = buf.toString("utf8");
    if (text.includes("�")) text = buf.toString("latin1");

    const { lines, skipped } = parseStatement(text);
    if (!lines.length) {
      return {
        fieldErrors: { file: "Não achei lançamentos. Exporte em CSV ou OFX, com colunas de data e valor." },
        message: "Nenhum lançamento encontrado no arquivo.",
      };
    }
    const batch = randomUUID();
    const rows = lines.map((l) => ({
      batch_id: batch,
      fingerprint: createHash("sha256").update(l.key).digest("hex"),
      posted_on: l.postedOn,
      amount: l.amount,
      description: l.description,
      imported_by: profile.id,
    }));
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("bank_statement_lines")
      .upsert(rows, { onConflict: "fingerprint", ignoreDuplicates: true })
      .select("id");
    if (error) return { message: "Não foi possível importar. Confira sua internet e tente de novo." };
    const added = data?.length ?? 0;
    const repeated = rows.length - added;
    refresh();
    const parts = [`${added} ${added === 1 ? "lançamento novo" : "lançamentos novos"}`];
    if (repeated) parts.push(`${repeated} já importados antes`);
    if (skipped) parts.push(`${skipped} linhas sem valor (saldo, cabeçalho) puladas`);
    return { ok: true, message: `Extrato lido: ${parts.join(", ")}.` };
  });
}

const matchSchema = z.object({ lineId: z.uuid(), fundId: z.uuid(), studentId: z.uuid() });

/** Confirma o pagamento do aluno na vaquinha usando o valor que caiu no extrato. */
export async function confirmFromStatement(lineId: string, fundId: string, studentId: string): Promise<ActionState> {
  const profile = await requireStaff();
  const parsed = matchSchema.safeParse({ lineId, fundId, studentId });
  if (!parsed.success) return { message: "Pedido inválido." };
  const supabase = await createClient();
  const { data: line } = await supabase.from("bank_statement_lines").select("amount, status").eq("id", parsed.data.lineId).maybeSingle();
  if (!line || line.status !== "pending") return { message: "Essa linha do extrato já foi resolvida." };
  if (line.amount <= 0) return { message: "Só entradas confirmam pagamentos." };

  const { data: current } = await supabase
    .from("fund_participants")
    .select("status")
    .eq("fund_id", parsed.data.fundId)
    .eq("student_id", parsed.data.studentId)
    .maybeSingle();
  if (!current) return { message: "Essa pessoa não está na vaquinha." };
  if (current.status === "confirmed") return { message: "Esse pagamento já estava confirmado." };
  const { error } = await supabase
    .from("fund_participants")
    .update({ status: "confirmed", amount: line.amount, method: "pix" })
    .eq("fund_id", parsed.data.fundId)
    .eq("student_id", parsed.data.studentId);
  if (error) return { message: "Não foi possível confirmar." };
  await supabase
    .from("bank_statement_lines")
    .update({
      status: "matched",
      matched_fund_id: parsed.data.fundId,
      matched_student_id: parsed.data.studentId,
      resolved_by: profile.id,
      resolved_at: new Date().toISOString(),
    })
    .eq("id", parsed.data.lineId);
  refresh();
  return { ok: true, message: "Pagamento confirmado pelo extrato." };
}

/** Marca a linha como "não é da turma" (ou devolve para a fila). */
export async function setLineIgnored(lineId: string, ignored: boolean): Promise<ActionState> {
  const profile = await requireStaff();
  const id = z.uuid().safeParse(lineId);
  if (!id.success) return { message: "Linha inválida." };
  const supabase = await createClient();
  const { error } = await supabase
    .from("bank_statement_lines")
    .update(
      ignored
        ? { status: "ignored", resolved_by: profile.id, resolved_at: new Date().toISOString() }
        : { status: "pending", resolved_by: null, resolved_at: null },
    )
    .eq("id", id.data)
    .in("status", ignored ? ["pending"] : ["ignored"]);
  if (error) return { message: "Não foi possível salvar." };
  refresh();
  return { ok: true, message: ignored ? "Linha deixada de lado." : "Linha de volta para conferir." };
}
