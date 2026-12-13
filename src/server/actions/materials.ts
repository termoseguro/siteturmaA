"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { audit } from "@/lib/audit";
import { isStaff, requireStaff, requireStudent } from "@/lib/auth/guards";
import { fieldErrorsFrom, type ActionState } from "@/lib/forms";
import { runOnce } from "@/lib/idempotency";
import { MATERIAL_KINDS, MATERIAL_MAX_BYTES } from "@/lib/materials";
import { createClient } from "@/lib/supabase/server";

// Banco de materiais. Aluno envia (fica em revisão); a representação publica direto,
// revisa os envios, edita e exclui.

const optional = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Máximo de ${max} caracteres.`)
    .transform((v) => (v === "" ? null : v));

const uuid = z.uuid();
const str = (fd: FormData, k: string) => {
  const v = fd.get(k);
  return typeof v === "string" ? v : "";
};

const materialSchema = z.object({
  id: z
    .string()
    .transform((v) => (v === "" ? null : v))
    .pipe(uuid.nullable()),
  semester_id: uuid,
  subject_id: z
    .string()
    .transform((v) => (v === "" ? null : v))
    .pipe(uuid.nullable()),
  kind: z.enum(MATERIAL_KINDS, "Escolha o tipo."),
  title: z.string().trim().min(3, "Dê um título curto.").max(140, "Máximo de 140 caracteres."),
  description: optional(1000),
  url: z
    .string()
    .trim()
    .max(1000, "Link muito longo.")
    .transform((v) => (v === "" ? null : v))
    .pipe(z.url({ protocol: /^https?$/, error: "Cole um link que comece com https://" }).nullable()),
  file_path: optional(400),
  file_name: optional(200),
  file_size: z
    .string()
    .transform((v) => (v === "" ? null : Number(v)))
    .pipe(z.number().int().min(0).max(MATERIAL_MAX_BYTES, "Arquivo maior que 25 MB.").nullable()),
  mime_type: optional(120),
});

export async function saveMaterial(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const profile = await requireStudent();
  const staff = isStaff(profile);
  return runOnce(`material:${profile.id}`, formData, async () => {
    const parsed = materialSchema.safeParse({
      id: str(formData, "id"),
      semester_id: str(formData, "semester_id"),
      subject_id: str(formData, "subject_id"),
      kind: str(formData, "kind"),
      title: str(formData, "title"),
      description: str(formData, "description"),
      url: str(formData, "url"),
      file_path: str(formData, "file_path"),
      file_name: str(formData, "file_name"),
      file_size: str(formData, "file_size"),
      mime_type: str(formData, "mime_type"),
    });
    if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), message: "Revise os campos." };
    const { id, file_path, file_name, file_size, mime_type, ...values } = parsed.data;
    const supabase = await createClient();

    // Edição: só a representação (título, matéria, tipo, descrição, link).
    if (id) {
      if (!staff) return { message: "Só a representação edita materiais." };
      const { data: current } = await supabase.from("materials").select("file_path").eq("id", id).maybeSingle();
      if (!current) return { message: "Material não encontrado." };
      if (!values.url && !current.file_path) return { fieldErrors: { url: "Cole o link." }, message: "Falta o link." };
      const { error } = await supabase.from("materials").update(values).eq("id", id);
      if (error) return { message: "Não foi possível salvar." };
      await audit(profile.id, "material.update", "material", id, { title: values.title });
      revalidatePath("/", "layout");
      return { ok: true, message: "Material atualizado." };
    }

    if (!file_path && !values.url) return { fieldErrors: { url: "Anexe um arquivo ou cole um link." }, message: "Falta o arquivo ou o link." };
    if (file_path && !file_path.startsWith(`${profile.id}/`)) return { message: "Arquivo inválido." };

    const { data, error } = await supabase
      .from("materials")
      .insert({
        ...values,
        url: file_path ? null : values.url,
        file_path,
        file_name: file_path ? file_name : null,
        file_size: file_path ? file_size : null,
        mime_type: file_path ? mime_type : null,
        uploaded_by: profile.id,
        status: staff ? "publicado" : "pendente",
      })
      .select("id")
      .single();
    if (error) {
      if (error.message.includes("Limite")) return { message: "Você já enviou 10 materiais hoje. Tente amanhã." };
      return { message: "Não foi possível enviar o material." };
    }
    if (staff) await audit(profile.id, "material.create", "material", data.id, { title: values.title });
    revalidatePath("/", "layout");
    return {
      ok: true,
      message: staff ? "Material publicado para a turma." : "Enviado! A representação dá uma olhada e publica em breve.",
    };
  });
}

export async function deleteMaterial(materialId: string): Promise<ActionState> {
  const profile = await requireStudent();
  const id = uuid.safeParse(materialId);
  if (!id.success) return { message: "Material inválido." };
  const supabase = await createClient();
  // RLS: o próprio autor ou a representação.
  const { data, error } = await supabase.from("materials").delete().eq("id", id.data).select("title, file_path");
  if (error || !data?.length) return { message: "Não foi possível excluir." };
  if (data[0].file_path) await supabase.storage.from("materials").remove([data[0].file_path]);
  if (isStaff(profile)) await audit(profile.id, "material.delete", "material", id.data, { title: data[0].title });
  revalidatePath("/", "layout");
  return { ok: true, message: "Material excluído." };
}

export async function reviewMaterial(materialId: string, status: "publicado" | "recusado" | "pendente", note?: string): Promise<ActionState> {
  const staff = await requireStaff();
  const id = uuid.safeParse(materialId);
  const st = z.enum(["publicado", "recusado", "pendente"]).safeParse(status);
  const n = optional(500).safeParse(note ?? "");
  if (!id.success || !st.success || !n.success) return { message: "Pedido inválido." };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("materials")
    .update({ status: st.data, review_note: st.data === "recusado" ? n.data : null })
    .eq("id", id.data)
    .select("id");
  if (error || !data?.length) return { message: "Não foi possível atualizar." };
  await audit(staff.id, `material.${st.data}`, "material", id.data);
  revalidatePath("/", "layout");
  return {
    ok: true,
    message: st.data === "publicado" ? "Publicado para a turma." : st.data === "recusado" ? "Material recusado." : "Voltou para revisão.",
  };
}
