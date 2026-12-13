"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { audit } from "@/lib/audit";
import { requireStaff, requireStudent } from "@/lib/auth/guards";
import { fieldErrorsFrom, type ActionState } from "@/lib/forms";
import { runOnce } from "@/lib/idempotency";
import { getActiveSemester } from "@/lib/semesters";
import { cleanTags } from "@/lib/social";
import { createClient } from "@/lib/supabase/server";

// Compras coletivas: qualquer aluno aprovado organiza um lote; a turma entra com
// opção (tamanho/cor) e quantidade. O portal não recebe pagamento.

export type SaveLotResult = ActionState & { id?: string };

const optional = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Máximo de ${max} caracteres.`)
    .transform((v) => (v === "" ? null : v));

function parsePrice(raw: string): number | null {
  const v = raw.replace(/[^\d.,]/g, "");
  if (!v) return null;
  if (v.includes(",")) return Number(v.replace(/\./g, "").replace(",", "."));
  return Number(v);
}

const lotSchema = z.object({
  id: z
    .string()
    .transform((v) => (v === "" ? null : v))
    .pipe(z.uuid().nullable()),
  title: z.string().trim().min(3, "Dê um nome à compra.").max(100, "Máximo de 100 caracteres."),
  description: optional(2000),
  unit_price: z
    .string()
    .transform(parsePrice)
    .refine((v) => v === null || (Number.isFinite(v) && v >= 0 && v < 100_000_000), "Preço inválido."),
  min_quantity: z
    .string()
    .transform((v) => (v.trim() === "" ? null : Number(v)))
    .refine((v) => v === null || (Number.isInteger(v) && v > 0 && v <= 10_000), "Número inválido."),
  deadline: z
    .string()
    .transform((v) => (v === "" ? null : v))
    .refine((v) => v === null || !Number.isNaN(Date.parse(v)), "Data inválida."),
  options: z.array(z.string()).transform((v) => cleanTags(v, 20)),
  pickup_info: optional(300),
  payment_info: optional(300),
  photo_path: z
    .string()
    .transform((v) => (v === "" ? null : v))
    .nullable(),
});

export async function saveLot(_prev: ActionState, formData: FormData): Promise<SaveLotResult> {
  const profile = await requireStudent();
  return runOnce(`lot:${profile.id}`, formData, async () => {
    const str = (k: string) => {
      const v = formData.get(k);
      return typeof v === "string" ? v : "";
    };
    const parsed = lotSchema.safeParse({
      id: str("id"),
      title: str("title"),
      description: str("description"),
      unit_price: str("unit_price"),
      min_quantity: str("min_quantity"),
      deadline: str("deadline"),
      options: formData.getAll("options").filter((v): v is string => typeof v === "string"),
      pickup_info: str("pickup_info"),
      payment_info: str("payment_info"),
      photo_path: str("photo_path"),
    });
    if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), message: "Revise os campos marcados." };
    const { id, photo_path, deadline, ...rest } = parsed.data;
    if (photo_path && !photo_path.startsWith(`${profile.id}/`)) return { message: "Foto inválida." };
    // "AAAA-MM-DD" do campo de data → fim do dia no horário da fronteira (UTC-3).
    const deadlineIso = deadline ? new Date(`${deadline}T23:59:00-03:00`).toISOString() : null;
    const values = { ...rest, deadline: deadlineIso };

    const supabase = await createClient();
    if (id) {
      const { data: current } = await supabase.from("board_posts").select("author_id, photo_path").eq("id", id).maybeSingle();
      if (!current || current.author_id !== profile.id) return { message: "Compra não encontrada." };
      const { error } = await supabase
        .from("board_posts")
        .update({ ...values, ...(photo_path ? { photo_path } : {}) })
        .eq("id", id);
      if (error) return { message: "Não foi possível salvar a compra." };
      revalidatePath("/", "layout");
      return { ok: true, id, message: "Compra atualizada." };
    }
    const semester = await getActiveSemester();
    if (!semester) return { message: "Nenhum semestre ativo." };
    const { data, error } = await supabase
      .from("board_posts")
      .insert({ ...values, photo_path, kind: "compra_coletiva", author_id: profile.id, semester_id: semester.id })
      .select("id")
      .single();
    if (error) return { message: "Não foi possível criar a compra." };
    revalidatePath("/", "layout");
    return { ok: true, id: data.id, message: "Compra criada. Compartilhe com a turma!" };
  });
}

export async function setLotStatus(lotId: string, status: "open" | "closed" | "canceled"): Promise<ActionState> {
  const profile = await requireStudent();
  const id = z.uuid().safeParse(lotId);
  if (!id.success || !["open", "closed", "canceled"].includes(status)) return { message: "Pedido inválido." };
  const supabase = await createClient();
  // RLS: autor (ou representação) pode atualizar.
  const { data, error } = await supabase.from("board_posts").update({ status }).eq("id", id.data).select("author_id");
  if (error || !data?.length) return { message: "Não foi possível atualizar a compra." };
  if (data[0].author_id !== profile.id) await audit(profile.id, `lot.${status}`, "board_post", id.data);
  revalidatePath("/", "layout");
  return {
    ok: true,
    message: status === "open" ? "Compra reaberta." : status === "closed" ? "Compra fechada. Hora de fazer o pedido!" : "Compra cancelada.",
  };
}

export async function deleteLot(lotId: string): Promise<ActionState> {
  await requireStudent();
  const id = z.uuid().safeParse(lotId);
  if (!id.success) return { message: "Compra inválida." };
  const supabase = await createClient();
  const { data, error } = await supabase.from("board_posts").delete().eq("id", id.data).select("photo_path");
  if (error || !data?.length) return { message: "Não foi possível excluir." };
  if (data[0].photo_path) await supabase.storage.from("board").remove([data[0].photo_path]);
  revalidatePath("/", "layout");
  return { ok: true, message: "Compra excluída." };
}

const joinSchema = z.object({
  post_id: z.uuid(),
  option: optional(40),
  quantity: z.coerce.number().int("Quantidade inválida.").min(1, "Pelo menos 1.").max(50, "No máximo 50."),
  note: optional(200),
});

export async function joinLot(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const profile = await requireStudent();
  const parsed = joinSchema.safeParse({
    post_id: formData.get("post_id") ?? "",
    option: formData.get("option") ?? "",
    quantity: formData.get("quantity") ?? "1",
    note: formData.get("note") ?? "",
  });
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), message: "Revise o pedido." };
  const supabase = await createClient();
  const { data: lot } = await supabase.from("board_posts").select("options").eq("id", parsed.data.post_id).maybeSingle();
  if (!lot) return { message: "Compra não encontrada." };
  if (lot.options.length && (!parsed.data.option || !lot.options.includes(parsed.data.option))) {
    return { fieldErrors: { option: "Escolha uma opção." }, message: "Escolha uma opção." };
  }
  const { error } = await supabase
    .from("board_interests")
    .upsert({ ...parsed.data, student_id: profile.id }, { onConflict: "post_id,student_id" });
  if (error) {
    if (error.message.includes("encerrado")) return { message: "Esta compra já foi encerrada." };
    return { message: "Não foi possível registrar seu pedido." };
  }
  revalidatePath("/", "layout");
  return { ok: true, message: "Pedido registrado. O organizador vai combinar pagamento e entrega." };
}

export async function leaveLot(lotId: string): Promise<ActionState> {
  const profile = await requireStudent();
  const id = z.uuid().safeParse(lotId);
  if (!id.success) return { message: "Compra inválida." };
  const supabase = await createClient();
  const { error } = await supabase.from("board_interests").delete().eq("post_id", id.data).eq("student_id", profile.id);
  if (error) return { message: "Não foi possível sair da compra." };
  revalidatePath("/", "layout");
  return { ok: true, message: "Você saiu da compra." };
}

// ----- Clube de benefícios (representação) -----------------------------------

const partnerSchema = z.object({
  id: z
    .string()
    .transform((v) => (v === "" ? null : v))
    .pipe(z.uuid().nullable()),
  name: z.string().trim().min(2, "Nome do parceiro.").max(80, "Máximo de 80 caracteres."),
  category: z.string().trim().min(2, "Categoria.").max(40, "Máximo de 40 caracteres."),
  discount: z.string().trim().min(2, "Qual é o benefício?").max(120, "Máximo de 120 caracteres."),
  description: optional(500),
  how_to_use: optional(500),
  coupon_code: optional(40),
  address: optional(200),
  url: z
    .string()
    .trim()
    .transform((v) => (v === "" ? null : /^https?:\/\//i.test(v) ? v : `https://${v}`))
    .refine((v) => {
      if (!v) return true;
      try {
        new URL(v);
        return true;
      } catch {
        return false;
      }
    }, "Link inválido."),
  instagram: z
    .string()
    .trim()
    .transform((v) => v.replace(/^https?:\/\/(www\.)?instagram\.com\//i, "").replace(/^@/, "").replace(/[/?#].*$/, ""))
    .refine((v) => v === "" || /^[A-Za-z0-9._]{1,30}$/.test(v), "Instagram inválido.")
    .transform((v) => (v === "" ? null : v)),
  valid_until: z
    .string()
    .transform((v) => (v === "" ? null : v))
    .refine((v) => v === null || /^\d{4}-\d{2}-\d{2}$/.test(v), "Data inválida."),
  is_active: z.boolean(),
  logo_path: z
    .string()
    .transform((v) => (v === "" ? null : v))
    .nullable(),
});

export async function savePartner(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const staff = await requireStaff();
  return runOnce(`partner:${staff.id}`, formData, async () => {
    const str = (k: string) => {
      const v = formData.get(k);
      return typeof v === "string" ? v : "";
    };
    const parsed = partnerSchema.safeParse({
      id: str("id"),
      name: str("name"),
      category: str("category"),
      discount: str("discount"),
      description: str("description"),
      how_to_use: str("how_to_use"),
      coupon_code: str("coupon_code"),
      address: str("address"),
      url: str("url"),
      instagram: str("instagram"),
      valid_until: str("valid_until"),
      is_active: formData.get("is_active") === "on",
      logo_path: str("photo_path"),
    });
    if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), message: "Revise os campos." };
    const { id, logo_path, ...values } = parsed.data;
    const supabase = await createClient();
    if (id) {
      const { error } = await supabase
        .from("partners")
        .update({ ...values, ...(logo_path ? { logo_path } : {}) })
        .eq("id", id);
      if (error) return { message: "Não foi possível salvar." };
      await audit(staff.id, "partner.update", "partner", id, { name: values.name });
    } else {
      const { data, error } = await supabase.from("partners").insert({ ...values, logo_path }).select("id").single();
      if (error) return { message: "Não foi possível cadastrar." };
      await audit(staff.id, "partner.create", "partner", data.id, { name: values.name });
    }
    revalidatePath("/", "layout");
    return { ok: true, message: id ? "Parceiro atualizado." : "Parceiro cadastrado." };
  });
}

export async function deletePartner(partnerId: string): Promise<ActionState> {
  const staff = await requireStaff();
  const id = z.uuid().safeParse(partnerId);
  if (!id.success) return { message: "Parceiro inválido." };
  const supabase = await createClient();
  const { data, error } = await supabase.from("partners").delete().eq("id", id.data).select("name, logo_path");
  if (error || !data?.length) return { message: "Não foi possível excluir." };
  if (data[0].logo_path) await supabase.storage.from("partners").remove([data[0].logo_path]);
  await audit(staff.id, "partner.delete", "partner", id.data, { name: data[0].name });
  revalidatePath("/", "layout");
  return { ok: true, message: "Parceiro excluído." };
}
