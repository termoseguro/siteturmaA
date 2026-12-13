import type { Metadata } from "next";
import Link from "next/link";
import { Images } from "lucide-react";

import { EmptyState } from "@/components/common/empty-state";
import { NewAlbum } from "@/components/photos/album-form";
import { PendingPhotos } from "@/components/photos/pending-photos";
import { List, ListItem } from "@/components/ui/list";
import { Badge } from "@/components/ui/badge";
import { listAlbums } from "@/lib/albums";
import { requireStaff } from "@/lib/auth/guards";
import { albumDateShort, photoCount } from "@/lib/photos";
import { getActiveSemester } from "@/lib/semesters";
import { signedUrlsFor } from "@/lib/storage";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Fotos da turma" };

export default async function AdminFotosPage() {
  await requireStaff();
  const supabase = await createClient();
  const semester = await getActiveSemester();
  const [albums, { data: pending }] = await Promise.all([
    listAlbums(),
    supabase
      .from("album_photos")
      .select("id, album_id, file_path, thumb_path, author:profiles!album_photos_uploaded_by_fkey(full_name)")
      .eq("status", "pendente")
      .order("created_at")
      .limit(300),
  ]);
  const urls = await signedUrlsFor("photos", (pending ?? []).flatMap((p) => [p.thumb_path, p.file_path]));
  const byAlbum = new Map<string, NonNullable<typeof pending>>();
  for (const p of pending ?? []) byAlbum.set(p.album_id, [...(byAlbum.get(p.album_id) ?? []), p]);
  const base = semester ? `/${semester.code}/fotos` : null;

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold tracking-[-0.02em]">Fotos da turma</h1>
        <p className="text-muted-foreground text-sm text-pretty">
          Você cria os álbuns e suas fotos já saem publicadas. As fotos que a turma manda esperam a sua revisão: confira se
          ninguém pediu para não aparecer.
        </p>
      </header>

      <NewAlbum semesterId={semester?.id ?? null} />

      {byAlbum.size > 0 ? (
        <section className="flex flex-col gap-5">
          <h2 className="flex items-center gap-2 text-lg font-bold tracking-[-0.02em]">
            Para revisar <Badge variant="highlight">{pending?.length ?? 0}</Badge>
          </h2>
          {[...byAlbum].map(([albumId, photos]) => {
            const album = albums.find((a) => a.id === albumId);
            return (
              <div key={albumId} className="surface squircle flex flex-col gap-3 rounded-2xl p-4">
                <p className="font-semibold">
                  {base && album ? (
                    <Link href={`${base}/${albumId}`} className="hover:underline">
                      {album.title}
                    </Link>
                  ) : (
                    (album?.title ?? "Álbum")
                  )}
                </p>
                <PendingPhotos
                  photos={photos.map((p) => ({
                    id: p.id,
                    thumbUrl: urls[p.thumb_path] ?? null,
                    fullUrl: urls[p.file_path] ?? null,
                    author: p.author?.full_name ?? null,
                  }))}
                />
              </div>
            );
          })}
        </section>
      ) : null}

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-bold tracking-[-0.02em]">Álbuns ({albums.length})</h2>
        {albums.length > 0 ? (
          <List>
            {albums.map((a) => (
              <ListItem
                key={a.id}
                href={base ? `${base}/${a.id}` : undefined}
                leading={
                  <span className="bg-muted grid size-12 place-items-center overflow-hidden rounded-xl">
                    {a.coverUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element -- URL temporária do Storage
                      <img src={a.coverUrl} alt="" className="size-full object-cover" />
                    ) : (
                      <Images className="text-muted-foreground size-5" aria-hidden />
                    )}
                  </span>
                }
                title={a.title}
                subtitle={
                  <span data-numeric>
                    {albumDateShort(a.event_date)} · {photoCount(a.count)}
                  </span>
                }
              />
            ))}
          </List>
        ) : (
          <EmptyState icon={<Images aria-hidden />} title="Nenhum álbum ainda" description="Crie o primeiro e avise a turma no grupo." />
        )}
      </section>
    </div>
  );
}
