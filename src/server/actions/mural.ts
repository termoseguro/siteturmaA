"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { audit } from "@/lib/audit";
import { requireStaff, requireStudent } from "@/lib/auth/guards";
import { fieldErrorsFrom, type ActionState } from "@/lib/forms";
import { runOnce } from "@/lib/idempotency";
import { createClient } from "@/lib/supabase/server";

// Mural da turma: tudo com o cliente do aluno. O banco (RLS + triggers) impõe limites
// diários, contadores e a ocultação automática com 3 denúncias.
// Nada daqui vai para IA nem para os grupos do WhatsApp.

const postSchema = z
  .object({
    body: z.string().trim().min(1, "Escreva alguma coisa.").max(1000, "Máximo de 1000 caracteres."),
    kudos_to: z
      .string()
      .transform((v) => (v === "" ? null : v))
      .pipe(z.uuid().nullable()),
    photo_path: z
      .string()
      .transform((v) => (v === "" ? null : v))
      .nullable(),
  });

function dbMessage(message: string | undefined, fallback: string) {
  if (message?.includes("Limite diário")) return "Você atingiu o limite de hoje. Volte amanhã.";
  if (message?.includes("indisponível")) return "Este post não está mais disponível.";
  return fallback;
}

export async function createPost(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const profile = await requireStudent();
  return runOnce(`post:${profile.id}`, formData, async () => {
    const parsed = postSchema.safeParse({
      body: formData.get("body") ?? "",
      kudos_to: formData.get("kudos_to") ?? "",
      photo_path: formData.get("photo_path") ?? "",
    });
    if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), message: "Revise o post." };
    const { body, kudos_to, photo_path } = parsed.data;
    if (photo_path && !photo_path.startsWith(`${profile.id}/`)) return { message: "Foto inválida." };
    if (kudos_to === profile.id) return { fieldErrors: { kudos_to: "Elogie um colega, não você mesmo." } };

    const supabase = await createClient();
    const { error } = await supabase.from("posts").insert({
      author_id: profile.id,
      body,
      photo_path,
      kind: kudos_to ? "kudos" : "post",
      kudos_to,
    });
    if (error) return { message: dbMessage(error.message, "Não foi possível publicar.") };
    revalidatePath("/", "layout");
    return { ok: true, message: kudos_to ? "Elogio publicado." : "Publicado no mural." };
  });
}

export async function deletePost(postId: string): Promise<ActionState> {
  const profile = await requireStudent();
  const id = z.uuid().safeParse(postId);
  if (!id.success) return { message: "Post inválido." };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("posts")
    .delete()
    .eq("id", id.data)
    .eq("author_id", profile.id)
    .select("photo_path");
  if (error || !data?.length) return { message: "Não foi possível apagar." };
  if (data[0].photo_path) await supabase.storage.from("posts").remove([data[0].photo_path]);
  revalidatePath("/", "layout");
  return { ok: true, message: "Post apagado." };
}

export async function setLike(postId: string, liked: boolean): Promise<ActionState> {
  const profile = await requireStudent();
  const id = z.uuid().safeParse(postId);
  if (!id.success) return { message: "Post inválido." };
  const supabase = await createClient();
  const { error } = liked
    ? await supabase.from("post_likes").upsert({ post_id: id.data, student_id: profile.id }, { ignoreDuplicates: true })
    : await supabase.from("post_likes").delete().eq("post_id", id.data).eq("student_id", profile.id);
  if (error) return { message: "Não foi possível curtir agora." };
  return { ok: true };
}

const commentSchema = z.object({
  post_id: z.uuid(),
  body: z.string().trim().min(1, "Escreva o comentário.").max(500, "Máximo de 500 caracteres."),
});

export async function addComment(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const profile = await requireStudent();
  return runOnce(`comment:${profile.id}`, formData, async () => {
    const parsed = commentSchema.safeParse({ post_id: formData.get("post_id") ?? "", body: formData.get("body") ?? "" });
    if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), message: "Revise o comentário." };
    const supabase = await createClient();
    const { error } = await supabase
      .from("post_comments")
      .insert({ post_id: parsed.data.post_id, author_id: profile.id, body: parsed.data.body });
    if (error) return { message: dbMessage(error.message, "Não foi possível comentar.") };
    revalidatePath("/", "layout");
    return { ok: true };
  });
}

export async function deleteComment(commentId: string): Promise<ActionState> {
  await requireStudent();
  const id = z.uuid().safeParse(commentId);
  if (!id.success) return { message: "Comentário inválido." };
  const supabase = await createClient();
  // RLS: o autor do comentário, o dono do post ou a representação.
  const { data, error } = await supabase.from("post_comments").delete().eq("id", id.data).select("id");
  if (error || !data?.length) return { message: "Não foi possível apagar o comentário." };
  revalidatePath("/", "layout");
  return { ok: true, message: "Comentário apagado." };
}

const reportSchema = z.object({
  id: z.uuid(),
  reason: z.string().trim().min(3, "Conte em poucas palavras o motivo.").max(300, "Máximo de 300 caracteres."),
});

export async function reportPost(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const profile = await requireStudent();
  const parsed = reportSchema.safeParse({ id: formData.get("id") ?? "", reason: formData.get("reason") ?? "" });
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), message: "Revise o motivo." };
  const supabase = await createClient();
  const { error } = await supabase
    .from("post_reports")
    .insert({ post_id: parsed.data.id, reporter_id: profile.id, reason: parsed.data.reason });
  if (error) {
    if (error.code === "23505") return { ok: true, message: "Você já denunciou este post. A representação vai olhar." };
    return { message: "Não foi possível enviar a denúncia." };
  }
  revalidatePath("/admin/contato");
  return { ok: true, message: "Denúncia enviada. Obrigado por cuidar da turma." };
}

export async function moderatePost(postId: string, hide: boolean): Promise<ActionState> {
  const staff = await requireStaff();
  const id = z.uuid().safeParse(postId);
  if (!id.success) return { message: "Post inválido." };
  const supabase = await createClient();
  const { error } = await supabase
    .from("posts")
    .update(hide ? { status: "hidden", hidden_reason: "Ocultado pela representação" } : { status: "visible", hidden_reason: null, report_count: 0 })
    .eq("id", id.data);
  if (error) return { message: "Não foi possível atualizar o post." };
  await audit(staff.id, hide ? "post.hide" : "post.restore", "post", id.data);
  revalidatePath("/", "layout");
  return { ok: true, message: hide ? "Post ocultado." : "Post de volta ao mural." };
}
