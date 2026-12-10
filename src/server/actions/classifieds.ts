"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { audit } from "@/lib/audit";
import { requireStaff, requireStudent } from "@/lib/auth/guards";
import { CATEGORIES_WITH_PRICE, CLASSIFIED_CATEGORIES, CURRENCIES } from "@/lib/classifieds";
import { fieldErrorsFrom, type ActionState } from "@/lib/forms";
import { runOnce } from "@/lib/idempotency";
import { createClient } from "@/lib/supabase/server";

// Classificados: tudo com o cliente do aluno; o banco (RLS + trigger classifieds_guard)
// impõe limite de 3 ativos, validade de 30 dias e que só a representação oculta anúncios.
// Nada daqui vai para IA nem para os grupos do WhatsApp (anti-banimento).

export type SaveClassifiedResult = ActionState & { id?: string };

/** "1.500,50" → 1500.5; "150.000" → 150000; "20.5" → 20.5; "R$ 30" → 30. */
function parsePrice(raw: string): number {
  const v = raw.replace(/[^\d.,]/g, "");
  if (!v) return Number.NaN;
  if (v.includes(",")) return Number(v.replace(/\./g, "").replace(",", "."));
  if (/^\d{1,3}(\.\d{3})+$/.test(v)) return Number(v.replace(/\./g, ""));
  return Number(v);
}

const priceField = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : parsePrice(v)))
  .refine((v) => v === null || (Number.isFinite(v) && v >= 0 && v <= 1_000_000_000), "Preço inválido.");

const schema = z.object({
  id: z
    .string()
    .transform((v) => (v === "" ? null : v))
    .pipe(z.uuid().nullable()),
  category: z.enum(CLASSIFIED_CATEGORIES, "Escolha a categoria."),
  title: z.string().trim().min(3, "Dê um título curto.").max(80, "Máximo de 80 caracteres."),
  body: z.string().trim().max(1000, "Máximo de 1000 caracteres."),
  price: priceField,
  currency: z.enum(CURRENCIES),
  photo_path: z
    .string()
    .transform((v) => (v === "" ? null : v))
    .nullable(),
});

function mapDbError(message: string | undefined): string {
  if (message?.includes("Limite de 3")) return "Você já tem 3 anúncios ativos. Encerre um para publicar outro.";
  if (message?.includes("oculto")) return "Este anúncio foi ocultado pela representação.";
  return "Não foi possível salvar o anúncio.";
}

export async function saveClassified(_prev: ActionState, formData: FormData): Promise<SaveClassifiedResult> {
  const profile = await requireStudent();
  return runOnce(`classified:${profile.id}`, formData, () => persist(profile.id, formData));
}

async function persist(userId: string, formData: FormData): Promise<SaveClassifiedResult> {
  const str = (k: string) => {
    const v = formData.get(k);
    return typeof v === "string" ? v : "";
  };
  const parsed = schema.safeParse({
    id: str("id"),
    category: str("category"),
    title: str("title"),
    body: str("body"),
    price: str("price"),
    currency: str("currency") || "BRL",
    photo_path: str("photo_path"),
  });
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), message: "Revise os campos marcados." };
  const { id, photo_path, ...rest } = parsed.data;

  // Foto só da pasta do próprio aluno.
  if (photo_path && !photo_path.startsWith(`${userId}/`)) return { message: "Foto inválida." };

  const withPrice = CATEGORIES_WITH_PRICE.includes(rest.category) && rest.price !== null;
  const values = {
    ...rest,
    price: withPrice ? rest.price : null,
    currency: withPrice ? rest.currency : null,
  };

  const supabase = await createClient();
  if (id) {
    const { data: current } = await supabase.from("classifieds").select("author_id, photo_path").eq("id", id).maybeSingle();
    if (!current || current.author_id !== userId) return { message: "Anúncio não encontrado." };
    // photo_path vazio no formulário = manter a atual; "remove" = tirar a foto.
    const nextPhoto = str("remove_photo") === "on" ? null : (photo_path ?? current.photo_path);
    const { error } = await supabase.from("classifieds").update({ ...values, photo_path: nextPhoto }).eq("id", id);
    if (error) return { message: mapDbError(error.message) };
    if (current.photo_path && current.photo_path !== nextPhoto) {
      await supabase.storage.from("classifieds").remove([current.photo_path]);
    }
    revalidatePath("/", "layout");
    return { ok: true, id, message: "Anúncio atualizado." };
  }

  const { data, error } = await supabase
    .from("classifieds")
    .insert({ ...values, photo_path, author_id: userId })
    .select("id")
    .single();
  if (error) return { message: mapDbError(error.message) };
  revalidatePath("/", "layout");
  return { ok: true, id: data.id, message: "Anúncio publicado. Vale por 30 dias." };
}

/** Autor: encerrar (vendido/resolvido) ou reabrir/renovar por mais 30 dias. */
export async function setClassifiedOpen(classifiedId: string, open: boolean): Promise<ActionState> {
  const profile = await requireStudent();
  const id = z.uuid().safeParse(classifiedId);
  if (!id.success) return { message: "Anúncio inválido." };
  const supabase = await createClient();
  const expires = new Date(Date.now() + 30 * 86_400_000).toISOString();
  const { data, error } = await supabase
    .from("classifieds")
    .update(open ? { status: "active", expires_at: expires } : { status: "closed" })
    .eq("id", id.data)
    .eq("author_id", profile.id)
    .select("id");
  if (error || !data?.length) return { message: error ? mapDbError(error.message) : "Anúncio não encontrado." };
  revalidatePath("/", "layout");
  return { ok: true, message: open ? "Anúncio no ar por mais 30 dias." : "Anúncio encerrado." };
}

export async function deleteClassified(classifiedId: string): Promise<ActionState> {
  const profile = await requireStudent();
  const id = z.uuid().safeParse(classifiedId);
  if (!id.success) return { message: "Anúncio inválido." };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("classifieds")
    .delete()
    .eq("id", id.data)
    .eq("author_id", profile.id)
    .select("photo_path");
  if (error || !data?.length) return { message: "Não foi possível excluir o anúncio." };
  if (data[0].photo_path) await supabase.storage.from("classifieds").remove([data[0].photo_path]);
  revalidatePath("/", "layout");
  return { ok: true, message: "Anúncio excluído." };
}

const reportSchema = z.object({
  id: z.uuid(),
  reason: z.string().trim().min(3, "Conte em poucas palavras o motivo.").max(300, "Máximo de 300 caracteres."),
});

export async function reportClassified(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const profile = await requireStudent();
  const parsed = reportSchema.safeParse({ id: formData.get("id") ?? "", reason: formData.get("reason") ?? "" });
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), message: "Revise o motivo." };
  const supabase = await createClient();
  const { error } = await supabase
    .from("classified_reports")
    .insert({ classified_id: parsed.data.id, reporter_id: profile.id, reason: parsed.data.reason });
  if (error) {
    if (error.code === "23505") return { ok: true, message: "Você já denunciou este anúncio. A representação vai olhar." };
    return { message: "Não foi possível enviar a denúncia." };
  }
  revalidatePath("/admin/contato");
  return { ok: true, message: "Denúncia enviada. Obrigado por cuidar da turma." };
}

// ----- Representação --------------------------------------------------------

export async function moderateClassified(classifiedId: string, hide: boolean, reason?: string): Promise<ActionState> {
  const staff = await requireStaff();
  const id = z.uuid().safeParse(classifiedId);
  if (!id.success) return { message: "Anúncio inválido." };
  const supabase = await createClient();
  const { error } = await supabase
    .from("classifieds")
    .update(
      hide
        ? { status: "hidden", hidden_reason: reason?.slice(0, 300) || "Ocultado pela representação", hidden_by: staff.id }
        : { status: "active", hidden_reason: null, hidden_by: null, report_count: 0 },
    )
    .eq("id", id.data);
  if (error) return { message: "Não foi possível atualizar o anúncio." };
  await audit(staff.id, hide ? "classified.hide" : "classified.restore", "classified", id.data);
  revalidatePath("/", "layout");
  return { ok: true, message: hide ? "Anúncio ocultado." : "Anúncio de volta ao ar." };
}
