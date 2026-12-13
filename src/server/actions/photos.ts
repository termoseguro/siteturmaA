"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { audit } from "@/lib/audit";
import { isStaff, requireStaff, requireStudent } from "@/lib/auth/guards";
import { fieldErrorsFrom, type ActionState } from "@/lib/forms";
import { runOnce } from "@/lib/idempotency";
import { PHOTO_MAX_BYTES, PHOTOS_PER_BATCH } from "@/lib/photos";
import { createClient } from "@/lib/supabase/server";

// Álbum de fotos. A representação cria e edita álbuns e publica fotos direto;
// alunos enviam fotos para álbuns abertos e elas esperam a revisão.

const uuid = z.uuid();
const str = (fd: FormData, k: string) => {
  const v = fd.get(k);
  return typeof v === "string" ? v : "";
};
const optional = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Máximo de ${max} caracteres.`)
    .transform((v) => (v === "" ? null : v));

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** Álbum sem capa ganha a primeira foto publicada (a capa some se a foto for apagada). */
async function ensureCover(supabase: Supabase, albumId: string) {
  const { data: album } = await supabase.from("photo_albums").select("cover_photo_id").eq("id", albumId).maybeSingle();
  if (!album || album.cover_photo_id) return;
  const { data: first } = await supabase
    .from("album_photos")
    .select("id")
    .eq("album_id", albumId)
    .eq("status", "publicado")
    .order("created_at")
    .limit(1)
    .maybeSingle();
  if (first) await supabase.from("photo_albums").update({ cover_photo_id: first.id }).eq("id", albumId);
}

// ----- Álbuns (só a representação) -------------------------------------------

const albumSchema = z.object({
  id: z
    .string()
    .transform((v) => (v === "" ? null : v))
    .pipe(uuid.nullable()),
  semester_id: z
    .string()
    .transform((v) => (v === "" ? null : v))
    .pipe(uuid.nullable()),
  title: z.string().trim().min(3, "Dê um título ao álbum.").max(120, "Máximo de 120 caracteres."),
  description: optional(2000),
  event_date: z.iso.date("Escolha a data."),
  location: optional(200),
  accepts_uploads: z.boolean(),
});

export async function saveAlbum(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const staff = await requireStaff();
  return runOnce(`album:${staff.id}`, formData, async () => {
    const parsed = albumSchema.safeParse({
      id: str(formData, "id"),
      semester_id: str(formData, "semester_id"),
      title: str(formData, "title"),
      description: str(formData, "description"),
      event_date: str(formData, "event_date"),
      location: str(formData, "location"),
      accepts_uploads: formData.get("accepts_uploads") === "on",
    });
    if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), message: "Revise os campos." };
    const { id, semester_id, ...values } = parsed.data;
    const supabase = await createClient();

    if (id) {
      const { data, error } = await supabase.from("photo_albums").update(values).eq("id", id).select("id");
      if (error || !data?.length) return { message: "Não foi possível salvar o álbum." };
      await audit(staff.id, "album.update", "photo_album", id, { title: values.title });
      revalidatePath("/", "layout");
      return { ok: true, message: "Álbum atualizado." };
    }

    const { data, error } = await supabase
      .from("photo_albums")
      .insert({ ...values, semester_id, created_by: staff.id })
      .select("id")
      .single();
    if (error) return { message: "Não foi possível criar o álbum." };
    await audit(staff.id, "album.create", "photo_album", data.id, { title: values.title });
    revalidatePath("/", "layout");
    return { ok: true, message: "Álbum criado. Agora é só adicionar as fotos." };
  });
}

export async function deleteAlbum(albumId: string): Promise<ActionState> {
  const staff = await requireStaff();
  const id = uuid.safeParse(albumId);
  if (!id.success) return { message: "Álbum inválido." };
  const supabase = await createClient();
  const { data: photos } = await supabase.from("album_photos").select("file_path, thumb_path").eq("album_id", id.data);
  const { data, error } = await supabase.from("photo_albums").delete().eq("id", id.data).select("title");
  if (error || !data?.length) return { message: "Não foi possível excluir o álbum." };
  const paths = (photos ?? []).flatMap((p) => [p.file_path, p.thumb_path]);
  for (let i = 0; i < paths.length; i += 100) await supabase.storage.from("photos").remove(paths.slice(i, i + 100));
  await audit(staff.id, "album.delete", "photo_album", id.data, { title: data[0].title, photos: photos?.length ?? 0 });
  revalidatePath("/", "layout");
  return { ok: true, message: "Álbum excluído." };
}

export async function setAlbumCover(albumId: string, photoId: string): Promise<ActionState> {
  await requireStaff();
  const a = uuid.safeParse(albumId);
  const p = uuid.safeParse(photoId);
  if (!a.success || !p.success) return { message: "Pedido inválido." };
  const supabase = await createClient();
  const { data: photo } = await supabase
    .from("album_photos")
    .select("id")
    .eq("id", p.data)
    .eq("album_id", a.data)
    .eq("status", "publicado")
    .maybeSingle();
  if (!photo) return { message: "Só uma foto publicada do álbum pode ser a capa." };
  const { error } = await supabase.from("photo_albums").update({ cover_photo_id: p.data }).eq("id", a.data);
  if (error) return { message: "Não foi possível trocar a capa." };
  revalidatePath("/", "layout");
  return { ok: true, message: "Capa do álbum trocada." };
}

// ----- Fotos ------------------------------------------------------------------

const photoSchema = z.object({
  file_path: z.string().min(1).max(300),
  thumb_path: z.string().min(1).max(300),
  width: z.number().int().min(1).max(10000),
  height: z.number().int().min(1).max(10000),
  file_size: z.number().int().min(0).max(PHOTO_MAX_BYTES),
});
export type UploadedPhoto = z.infer<typeof photoSchema>;

/** Registra as fotos que o navegador já comprimiu e subiu para o Storage. */
export async function addPhotos(albumId: string, photos: UploadedPhoto[]): Promise<ActionState & { count?: number }> {
  const profile = await requireStudent();
  const staff = isStaff(profile);
  const a = uuid.safeParse(albumId);
  const list = z.array(photoSchema).min(1).max(PHOTOS_PER_BATCH).safeParse(photos);
  if (!a.success || !list.success) return { message: "Envio inválido." };
  const prefix = `${a.data}/${profile.id}/`;
  if (list.data.some((p) => !p.file_path.startsWith(prefix) || !p.thumb_path.startsWith(prefix))) {
    return { message: "Arquivo inválido." };
  }

  const supabase = await createClient();
  const { data: album } = await supabase.from("photo_albums").select("id, title, accepts_uploads").eq("id", a.data).maybeSingle();
  if (!album) return { message: "Álbum não encontrado." };
  if (!staff && !album.accepts_uploads) return { message: "Este álbum não está recebendo fotos." };

  const { error } = await supabase.from("album_photos").insert(
    list.data.map((p) => ({
      ...p,
      album_id: a.data,
      uploaded_by: profile.id,
      status: staff ? "publicado" : "pendente",
    })),
  );
  if (error) {
    if (error.message.includes("Limite")) return { message: "Você chegou ao limite de 60 fotos por dia. Tente amanhã." };
    if (error.message.includes("fechado")) return { message: "Este álbum não está recebendo fotos." };
    return { message: "Não foi possível salvar as fotos." };
  }
  if (staff) {
    await ensureCover(supabase, a.data);
    await audit(profile.id, "album.photos_add", "photo_album", a.data, { count: list.data.length });
  }
  revalidatePath("/", "layout");
  const n = list.data.length;
  return {
    ok: true,
    count: n,
    message: staff
      ? n === 1
        ? "Foto publicada no álbum."
        : `${n} fotos publicadas no álbum.`
      : n === 1
        ? "Foto enviada! A representação revisa e publica em breve."
        : `${n} fotos enviadas! A representação revisa e publica em breve.`,
  };
}

/** Apaga arquivos que subiram mas não viraram foto (o registro falhou). */
export async function discardUploads(paths: string[]): Promise<void> {
  const profile = await requireStudent();
  const list = z.array(z.string().max(300)).max(PHOTOS_PER_BATCH * 2).safeParse(paths);
  if (!list.success) return;
  const own = list.data.filter((p) => p.split("/")[1] === profile.id);
  if (own.length) await (await createClient()).storage.from("photos").remove(own);
}

export async function reviewPhotos(photoIds: string[], status: "publicado" | "recusado", note?: string): Promise<ActionState> {
  const staff = await requireStaff();
  const ids = z.array(uuid).min(1).max(200).safeParse(photoIds);
  const st = z.enum(["publicado", "recusado"]).safeParse(status);
  const n = optional(500).safeParse(note ?? "");
  if (!ids.success || !st.success || !n.success) return { message: "Pedido inválido." };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("album_photos")
    .update({ status: st.data, review_note: st.data === "recusado" ? n.data : null })
    .in("id", ids.data)
    .select("album_id");
  if (error || !data?.length) return { message: "Não foi possível atualizar." };
  if (st.data === "publicado") for (const albumId of new Set(data.map((d) => d.album_id))) await ensureCover(supabase, albumId);
  await audit(staff.id, `album.photos_${st.data}`, "album_photo", ids.data[0], { count: data.length });
  revalidatePath("/", "layout");
  const k = data.length;
  return {
    ok: true,
    message:
      st.data === "publicado" ? (k === 1 ? "Foto publicada." : `${k} fotos publicadas.`) : k === 1 ? "Foto recusada." : `${k} fotos recusadas.`,
  };
}

export async function deletePhoto(photoId: string): Promise<ActionState> {
  const profile = await requireStudent();
  const id = uuid.safeParse(photoId);
  if (!id.success) return { message: "Foto inválida." };
  const supabase = await createClient();
  // RLS: quem enviou ou a representação.
  const { data, error } = await supabase.from("album_photos").delete().eq("id", id.data).select("album_id, file_path, thumb_path");
  if (error || !data?.length) return { message: "Não foi possível excluir a foto." };
  await supabase.storage.from("photos").remove([data[0].file_path, data[0].thumb_path]);
  // Se era a capa, a representação escolhe outra (para aluno o RLS ignora o update).
  await ensureCover(supabase, data[0].album_id);
  if (isStaff(profile)) {
    await audit(profile.id, "album.photo_delete", "album_photo", id.data);
  }
  revalidatePath("/", "layout");
  return { ok: true, message: "Foto excluída." };
}

export async function updateCaption(photoId: string, caption: string): Promise<ActionState> {
  await requireStaff();
  const id = uuid.safeParse(photoId);
  const c = optional(300).safeParse(caption);
  if (!id.success || !c.success) return { message: "Legenda inválida (máximo de 300 caracteres)." };
  const supabase = await createClient();
  const { data, error } = await supabase.from("album_photos").update({ caption: c.data }).eq("id", id.data).select("id");
  if (error || !data?.length) return { message: "Não foi possível salvar a legenda." };
  revalidatePath("/", "layout");
  return { ok: true, message: "Legenda salva." };
}
