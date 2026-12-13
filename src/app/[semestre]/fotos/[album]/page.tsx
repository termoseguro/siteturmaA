import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CalendarDays, Hourglass, Images, MapPin } from "lucide-react";

import { AnnouncementBody } from "@/components/announcements/announcement-body";
import { BackLink } from "@/components/announcements/back-link";
import { PageTransition } from "@/components/brand/page-transition";
import { SectionHeading } from "@/components/brand/section-heading";
import { EmptyState } from "@/components/common/empty-state";
import { AlbumStaffActions } from "@/components/photos/album-form";
import { PendingPhotos } from "@/components/photos/pending-photos";
import { PhotoGallery, type GalleryPhoto } from "@/components/photos/photo-gallery";
import { PhotoUploader } from "@/components/photos/photo-uploader";
import { Badge } from "@/components/ui/badge";
import { getCurrentProfile, isStaff } from "@/lib/auth/guards";
import { albumDate, photoCount, PHOTO_STATUS_LABEL } from "@/lib/photos";
import { signedUrlsFor } from "@/lib/storage";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Álbum" };

const firstName = (a: { full_name: string; display_name: string | null } | null) =>
  a ? a.display_name?.trim() || a.full_name.split(" ")[0] : null;

export default async function AlbumPage({ params }: PageProps<"/[semestre]/fotos/[album]">) {
  const { semestre, album: albumId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(albumId)) notFound();
  const me = (await getCurrentProfile())!;
  const staff = isStaff(me);
  const supabase = await createClient();

  const [{ data: album }, { data: rows }] = await Promise.all([
    supabase
      .from("photo_albums")
      .select("id, title, description, event_date, location, accepts_uploads, cover_photo_id")
      .eq("id", albumId)
      .maybeSingle(),
    supabase
      .from("album_photos")
      .select(
        "id, file_path, thumb_path, width, height, caption, status, review_note, uploaded_by, created_at, author:profiles!album_photos_uploaded_by_fkey(full_name, display_name)",
      )
      .eq("album_id", albumId)
      .order("created_at"),
  ]);
  if (!album) notFound();

  const all = rows ?? [];
  const published = all.filter((p) => p.status === "publicado");
  const pendingReview = staff ? all.filter((p) => p.status === "pendente") : [];
  const mine = all.filter((p) => p.uploaded_by === me.id && p.status !== "publicado");
  const urls = await signedUrlsFor(
    "photos",
    [...published, ...pendingReview, ...mine].flatMap((p) => [p.thumb_path, p.file_path]),
  );

  const photos: GalleryPhoto[] = published.map((p) => ({
    id: p.id,
    thumbUrl: urls[p.thumb_path] ?? null,
    fullUrl: urls[p.file_path] ?? null,
    width: p.width,
    height: p.height,
    caption: p.caption,
    author: firstName(p.author),
    mine: p.uploaded_by === me.id,
  }));
  const canUpload = staff || album.accepts_uploads;

  return (
    <PageTransition>
      <article className="flex flex-col gap-7">
        <BackLink href={`/${semestre}/fotos`} label="Fotos da turma" />

        <header className="flex flex-col gap-3">
          <h1 className="text-[2rem] leading-[1.1] font-extrabold tracking-[-0.03em] text-balance">{album.title}</h1>
          <dl className="text-muted-foreground flex flex-col gap-1 text-[0.95rem]">
            <div className="flex items-center gap-2">
              <dt className="sr-only">Quando</dt>
              <CalendarDays className="size-4 shrink-0" aria-hidden />
              <dd>
                <time dateTime={album.event_date}>{albumDate(album.event_date)}</time>
                <span data-numeric> · {photoCount(published.length)}</span>
              </dd>
            </div>
            {album.location ? (
              <div className="flex items-center gap-2">
                <dt className="sr-only">Onde</dt>
                <MapPin className="size-4 shrink-0" aria-hidden />
                <dd>{album.location}</dd>
              </div>
            ) : null}
          </dl>
          {album.description ? <AnnouncementBody text={album.description} className="text-[0.98rem]" /> : null}
          {staff ? (
            <AlbumStaffActions
              album={{
                id: album.id,
                title: album.title,
                description: album.description,
                event_date: album.event_date,
                location: album.location,
                accepts_uploads: album.accepts_uploads,
              }}
              backHref={`/${semestre}/fotos`}
            />
          ) : null}
        </header>

        {canUpload ? <PhotoUploader albumId={album.id} userId={me.id} staff={staff} /> : null}

        {pendingReview.length > 0 ? (
          <section className="flex flex-col gap-3">
            <SectionHeading title={`Para revisar (${pendingReview.length})`} icon={<Hourglass aria-hidden />} />
            <PendingPhotos
              photos={pendingReview.map((p) => ({
                id: p.id,
                thumbUrl: urls[p.thumb_path] ?? null,
                fullUrl: urls[p.file_path] ?? null,
                author: p.author?.full_name ?? null,
              }))}
            />
          </section>
        ) : null}

        {!staff && mine.length > 0 ? (
          <section className="flex flex-col gap-3">
            <SectionHeading title="Suas fotos enviadas" icon={<Hourglass aria-hidden />} />
            <ul className="grid grid-cols-4 gap-2 sm:grid-cols-6">
              {mine.map((p) => (
                <li key={p.id} className="flex flex-col gap-1">
                  <div className="bg-muted relative aspect-square overflow-hidden rounded-xl">
                    {urls[p.thumb_path] ? (
                      // eslint-disable-next-line @next/next/no-img-element -- URL temporária do Storage
                      <img src={urls[p.thumb_path]} alt="Foto enviada por você" className="size-full object-cover" />
                    ) : null}
                  </div>
                  <Badge variant={p.status === "recusado" ? "danger" : "muted"} className="self-start">
                    {PHOTO_STATUS_LABEL[p.status]}
                  </Badge>
                  {p.status === "recusado" && p.review_note ? <p className="text-muted-foreground text-xs">{p.review_note}</p> : null}
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {photos.length > 0 ? (
          <section aria-label="Fotos do álbum">
            <PhotoGallery photos={photos} albumId={album.id} albumTitle={album.title} coverId={album.cover_photo_id} staff={staff} />
          </section>
        ) : (
          <EmptyState
            icon={<Images aria-hidden />}
            title="Álbum vazio por enquanto"
            description={canUpload ? "Mande as primeiras fotos desse dia." : "As fotos vão aparecer aqui."}
          />
        )}
      </article>
    </PageTransition>
  );
}
