"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { audit } from "@/lib/audit";
import { requireStaff } from "@/lib/auth/guards";
import { fieldErrorsFrom, type ActionState } from "@/lib/forms";
import { runOnce } from "@/lib/idempotency";
import { LINK_CATEGORIES } from "@/lib/links/categories";
import { createClient } from "@/lib/supabase/server";

// Toda action confere o papel de novo: Server Actions são endpoints públicos.

/** Aceita http(s), mailto: e tel:. "site.com/x" vira "https://site.com/x". */
function normalizeUrl(raw: string): string | null {
  const v = raw.trim();
  if (!v) return null;
  if (/^(mailto|tel):/i.test(v)) return v;
  if (/^https?:\/\//i.test(v)) return v;
  if (/^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(v)) return `https://${v}`;
  return v; // deixa o zod reclamar
}

const linkSchema = z
  .object({
    id: z
      .string()
      .transform((v) => (v === "" ? null : v))
      .pipe(z.uuid().nullable()),
    category: z.enum(LINK_CATEGORIES, "Escolha a categoria."),
    title: z.string().trim().min(2, "Dê um título.").max(100, "Máximo de 100 caracteres."),
    url: z
      .string()
      .transform(normalizeUrl)
      .pipe(
        z
          .string()
          .max(500, "Link muito longo.")
          .refine((v) => {
            if (/^(mailto|tel):/i.test(v)) return true;
            try {
              const u = new URL(v);
              return u.protocol === "https:" || u.protocol === "http:";
            } catch {
              return false;
            }
          }, "Link inválido. Use um endereço como https://…")
          .nullable(),
      ),
    body_md: z
      .string()
      .trim()
      .max(5000, "Máximo de 5000 caracteres.")
      .transform((v) => (v === "" ? null : v)),
    scope: z.union([z.literal("all"), z.uuid()]),
    is_published: z.boolean(),
    include_in_kb: z.boolean(),
  })
  .refine((v) => v.url || v.body_md, { path: ["url"], message: "Informe um link ou escreva o passo a passo." });

export async function saveLink(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const staff = await requireStaff();
  return runOnce(`link:${staff.id}`, formData, () => persistLink(staff.id, formData));
}

async function persistLink(staffId: string, formData: FormData): Promise<ActionState> {
  const str = (k: string) => {
    const v = formData.get(k);
    return typeof v === "string" ? v : "";
  };
  const parsed = linkSchema.safeParse({
    id: str("id"),
    category: str("category"),
    title: str("title"),
    url: str("url"),
    body_md: str("body_md"),
    scope: str("scope") || "all",
    is_published: formData.get("is_published") === "on",
    include_in_kb: formData.get("include_in_kb") === "on",
  });
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), message: "Revise os campos marcados." };
  const { id, scope, ...rest } = parsed.data;
  const values = { ...rest, semester_id: scope === "all" ? null : scope };

  const supabase = await createClient();
  if (id) {
    // Mudou de categoria? Vai para o fim da nova lista.
    const { data: current } = await supabase.from("quick_links").select("category").eq("id", id).maybeSingle();
    if (!current) return { message: "Link não encontrado." };
    const sort_order = current.category === values.category ? undefined : await nextSortOrder(values.category);
    const { error } = await supabase
      .from("quick_links")
      .update(sort_order === undefined ? values : { ...values, sort_order })
      .eq("id", id);
    if (error) return { message: "Não foi possível salvar o link." };
    await audit(staffId, "link.update", "quick_link", id, { title: values.title });
  } else {
    const { data, error } = await supabase
      .from("quick_links")
      .insert({ ...values, sort_order: await nextSortOrder(values.category) })
      .select("id")
      .single();
    if (error) return { message: "Não foi possível criar o link." };
    await audit(staffId, "link.create", "quick_link", data.id, { title: values.title });
  }

  revalidatePath("/", "layout");
  return { ok: true, message: id ? "Link atualizado." : "Link criado." };
}

async function nextSortOrder(category: (typeof LINK_CATEGORIES)[number]): Promise<number> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("quick_links")
    .select("sort_order")
    .eq("category", category)
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();
  return Math.min(32_000, (data?.sort_order ?? -1) + 1);
}

/** Sobe ou desce um link dentro da sua categoria (renumera a categoria 0, 1, 2…). */
export async function moveLink(linkId: string, direction: "up" | "down"): Promise<ActionState> {
  const staff = await requireStaff();
  const id = z.uuid().safeParse(linkId);
  if (!id.success || (direction !== "up" && direction !== "down")) return { message: "Pedido inválido." };

  const supabase = await createClient();
  const { data: link } = await supabase.from("quick_links").select("category").eq("id", id.data).maybeSingle();
  if (!link) return { message: "Link não encontrado." };

  const { data: siblings } = await supabase
    .from("quick_links")
    .select("id, sort_order")
    .eq("category", link.category)
    .order("sort_order")
    .order("created_at");
  const list = siblings ?? [];
  const index = list.findIndex((l) => l.id === id.data);
  const target = direction === "up" ? index - 1 : index + 1;
  if (index < 0 || target < 0 || target >= list.length) return { ok: true };

  [list[index], list[target]] = [list[target], list[index]];
  const changed = list.map((l, i) => ({ id: l.id, from: l.sort_order, to: i })).filter((l) => l.from !== l.to);
  const results = await Promise.all(
    changed.map((l) => supabase.from("quick_links").update({ sort_order: l.to }).eq("id", l.id)),
  );
  if (results.some((r) => r.error)) return { message: "Não foi possível reordenar." };

  await audit(staff.id, "link.reorder", "quick_link", id.data, { direction });
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function setLinkPublished(linkId: string, published: boolean): Promise<ActionState> {
  const staff = await requireStaff();
  const id = z.uuid().safeParse(linkId);
  if (!id.success) return { message: "Link inválido." };
  const supabase = await createClient();
  const { error } = await supabase.from("quick_links").update({ is_published: published }).eq("id", id.data);
  if (error) return { message: "Não foi possível atualizar o link." };
  await audit(staff.id, published ? "link.publish" : "link.unpublish", "quick_link", id.data);
  revalidatePath("/", "layout");
  return { ok: true, message: published ? "Link visível para a turma." : "Link oculto da turma." };
}

export async function deleteLink(linkId: string): Promise<ActionState> {
  const staff = await requireStaff();
  const id = z.uuid().safeParse(linkId);
  if (!id.success) return { message: "Link inválido." };
  const supabase = await createClient();
  const { data, error } = await supabase.from("quick_links").delete().eq("id", id.data).select("title");
  if (error || !data?.length) return { message: "Não foi possível excluir o link." };
  await audit(staff.id, "link.delete", "quick_link", id.data, { title: data[0].title });
  revalidatePath("/", "layout");
  return { ok: true, message: "Link excluído." };
}
