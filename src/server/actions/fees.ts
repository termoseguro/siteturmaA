"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { audit } from "@/lib/audit";
import { requireStaff } from "@/lib/auth/guards";
import { fieldErrorsFrom, type ActionState } from "@/lib/forms";
import { FEE_CURRENCIES } from "@/lib/fronteira/fees";
import { runOnce } from "@/lib/idempotency";
import { createClient } from "@/lib/supabase/server";

// Toda action confere o papel de novo: Server Actions são endpoints públicos.

/** "2.290.000", "2290000", "1.500,50" ou "1500.5" → número. */
function parseAmount(raw: string): number {
  const t = raw.trim().replace(/[\s₲$R]|Gs\.?/gi, "");
  if (!t) return NaN;
  if (t.includes(",")) return Number(t.replace(/\./g, "").replace(",", "."));
  // Só pontos: "2.290.000" é milhar; "1500.5" (um ponto e 1-2 casas) é decimal.
  if (/^\d{1,3}(\.\d{3})+$/.test(t)) return Number(t.replace(/\./g, ""));
  return Number(t);
}

const feeSchema = z.object({
  id: z
    .string()
    .transform((v) => (v === "" ? null : v))
    .pipe(z.uuid().nullable()),
  label: z.string().trim().min(2, "Dê um nome.").max(60, "Máximo de 60 caracteres."),
  amount: z
    .string()
    .transform(parseAmount)
    .pipe(z.number("Valor inválido.").positive("Informe um valor maior que zero.").lt(1_000_000_000, "Valor alto demais.")),
  currency: z.enum(FEE_CURRENCIES, "Escolha a moeda."),
  note: z
    .string()
    .trim()
    .max(200, "Máximo de 200 caracteres.")
    .transform((v) => (v === "" ? null : v)),
});

export async function saveFeePreset(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const staff = await requireStaff();
  return runOnce(`fee:${staff.id}`, formData, async () => {
    const str = (k: string) => {
      const v = formData.get(k);
      return typeof v === "string" ? v : "";
    };
    const parsed = feeSchema.safeParse({
      id: str("id"),
      label: str("label"),
      amount: str("amount"),
      currency: str("currency"),
      note: str("note"),
    });
    if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), message: "Revise os campos marcados." };
    const { id, ...values } = parsed.data;
    const supabase = await createClient();

    if (id) {
      const { error } = await supabase.from("fee_presets").update(values).eq("id", id);
      if (error) return { message: "Não foi possível salvar o valor." };
      await audit(staff.id, "fee.update", "fee_preset", id, { label: values.label, amount: values.amount });
    } else {
      const { data: last } = await supabase
        .from("fee_presets")
        .select("sort_order")
        .order("sort_order", { ascending: false })
        .limit(1)
        .maybeSingle();
      const { data, error } = await supabase
        .from("fee_presets")
        .insert({ ...values, sort_order: (last?.sort_order ?? 0) + 1, created_by: staff.id })
        .select("id")
        .single();
      if (error) return { message: "Não foi possível criar o valor." };
      await audit(staff.id, "fee.create", "fee_preset", data.id, { label: values.label, amount: values.amount });
    }

    revalidatePath("/", "layout");
    return { ok: true, message: id ? "Valor atualizado." : "Valor criado." };
  });
}

export async function deleteFeePreset(id: string): Promise<ActionState> {
  const staff = await requireStaff();
  if (!z.uuid().safeParse(id).success) return { message: "Valor não encontrado." };
  const supabase = await createClient();
  const { error } = await supabase.from("fee_presets").delete().eq("id", id);
  if (error) return { message: "Não foi possível excluir." };
  await audit(staff.id, "fee.delete", "fee_preset", id);
  revalidatePath("/", "layout");
  return { ok: true, message: "Valor excluído." };
}

/** Sobe ou desce um valor na lista (troca a ordem com o vizinho). */
export async function moveFeePreset(id: string, dir: "up" | "down"): Promise<ActionState> {
  await requireStaff();
  const supabase = await createClient();
  const { data: rows } = await supabase.from("fee_presets").select("id, sort_order").order("sort_order").order("created_at");
  const list = rows ?? [];
  const i = list.findIndex((r) => r.id === id);
  const j = dir === "up" ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= list.length) return { ok: true };
  // Renumera tudo (1, 2, 3...) com a troca feita: evita empates de sort_order.
  [list[i], list[j]] = [list[j], list[i]];
  const results = await Promise.all(
    list.map((r, k) => (r.sort_order === k + 1 ? null : supabase.from("fee_presets").update({ sort_order: k + 1 }).eq("id", r.id))),
  );
  if (results.some((r) => r?.error)) return { message: "Não foi possível mudar a ordem." };
  revalidatePath("/", "layout");
  return { ok: true };
}
