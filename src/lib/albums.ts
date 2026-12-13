import "server-only";

import type { AlbumSummary } from "@/components/photos/album-card";
import { signedUrlsFor } from "@/lib/storage";
import { createClient } from "@/lib/supabase/server";

/**
 * Álbuns da turma (mais recentes primeiro) com a capa e quantas fotos
 * publicadas cada um tem. Usa a sessão do aluno: o RLS decide o que aparece.
 */
export async function listAlbums({ limit, cover = "thumb" }: { limit?: number; cover?: "thumb" | "full" } = {}): Promise<(AlbumSummary & { description: string | null })[]> {
  const supabase = await createClient();
  let query = supabase
    .from("photo_albums")
    .select(
      "id, title, description, event_date, location, cover:album_photos!photo_albums_cover_fkey(file_path, thumb_path), photos:album_photos!album_photos_album_id_fkey(count)",
    )
    .eq("photos.status", "publicado")
    .order("event_date", { ascending: false })
    .order("created_at", { ascending: false });
  if (limit) query = query.limit(limit);
  const { data } = await query;
  const rows = data ?? [];
  // Capa grande (lista de álbuns) usa a foto inteira; a pequena (home) usa a miniatura.
  const coverPath = (r: (typeof rows)[number]) => (cover === "full" ? r.cover?.file_path : r.cover?.thumb_path);
  const urls = await signedUrlsFor("photos", rows.map(coverPath));
  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    description: r.description,
    event_date: r.event_date,
    location: r.location,
    coverUrl: urls[coverPath(r) ?? ""] ?? null,
    count: r.photos?.[0]?.count ?? 0,
  }));
}
