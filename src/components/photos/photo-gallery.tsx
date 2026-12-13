"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { ChevronLeft, ChevronRight, Download, ImageIcon, Pencil, Trash2, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { deletePhoto, setAlbumCover, updateCaption } from "@/server/actions/photos";

export type GalleryPhoto = {
  id: string;
  thumbUrl: string | null;
  fullUrl: string | null;
  width: number | null;
  height: number | null;
  caption: string | null;
  author: string | null;
  mine: boolean;
};

const overlayBtn =
  "grid size-11 shrink-0 place-items-center rounded-full bg-white/12 text-white backdrop-blur-md transition-colors hover:bg-white/22 outline-none focus-visible:ring-[3px] focus-visible:ring-white/60 disabled:opacity-40";

/**
 * Grade de miniaturas (quadradas, como no app de fotos do celular) e visualizador em tela cheia:
 * setas do teclado, deslizar o dedo, Esc para fechar. Baixar sai pelo link temporário.
 */
export function PhotoGallery({
  photos,
  albumId,
  albumTitle,
  coverId,
  staff,
}: {
  photos: GalleryPhoto[];
  albumId: string;
  albumTitle: string;
  coverId: string | null;
  staff: boolean;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState<number | null>(null);
  const [editing, setEditing] = useState(false);
  const [caption, setCaption] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [pending, start] = useTransition();
  const touchX = useRef<number | null>(null);

  const total = photos.length;
  // Depois de excluir, a lista encolhe: o índice fica dentro dela.
  const shown = index === null || total === 0 ? null : Math.min(index, total - 1);
  const current = shown !== null ? photos[shown] : null;

  const open = (i: number) => {
    setIndex(i);
    setEditing(false);
    setConfirmDelete(false);
    dialogRef.current?.showModal();
  };
  const close = () => dialogRef.current?.close();
  const go = useCallback(
    (delta: number) => {
      setIndex((i) => (i === null || total === 0 ? i : (Math.min(i, total - 1) + delta + total) % total));
      setEditing(false);
      setConfirmDelete(false);
    },
    [total],
  );

  // Excluiu a última foto do álbum: fecha o visualizador.
  useEffect(() => {
    if (total === 0) dialogRef.current?.close();
  }, [total]);

  function onKeyDown(e: React.KeyboardEvent) {
    if (editing) return;
    if (e.key === "ArrowRight") go(1);
    if (e.key === "ArrowLeft") go(-1);
  }

  function run(fn: () => Promise<{ ok?: boolean; message?: string }>, after?: () => void) {
    start(async () => {
      const res = await fn();
      if (res.ok) {
        toast.success(res.message ?? "Feito.");
        after?.();
      } else toast.error(res.message ?? "Não deu certo.");
    });
  }

  const canDelete = current && (staff || current.mine);

  return (
    <>
      <ul className="squircle grid grid-cols-3 gap-0.5 overflow-hidden rounded-2xl sm:grid-cols-4">
        {photos.map((p, i) => (
          <li key={p.id} className="bg-muted relative aspect-square">
            <button
              type="button"
              onClick={() => open(i)}
              className="group focus-visible:ring-ring absolute inset-0 overflow-hidden outline-none focus-visible:z-10 focus-visible:ring-[3px] focus-visible:ring-inset"
              aria-label={p.caption ? `Abrir foto: ${p.caption}` : `Abrir foto ${i + 1} de ${total}`}
            >
              {p.thumbUrl ? (
                // eslint-disable-next-line @next/next/no-img-element -- URL temporária do Storage
                <img
                  src={p.thumbUrl}
                  alt=""
                  loading={i < 12 ? "eager" : "lazy"}
                  decoding="async"
                  className="size-full object-cover transition-transform duration-300 ease-(--ease-out-soft) group-hover:scale-[1.03] motion-reduce:transition-none"
                />
              ) : (
                <ImageIcon className="text-muted-foreground m-auto size-6" aria-hidden />
              )}
            </button>
          </li>
        ))}
      </ul>

      <dialog
        ref={dialogRef}
        onClose={() => setIndex(null)}
        onKeyDown={onKeyDown}
        aria-label={`Fotos do álbum ${albumTitle}`}
        className="m-0 h-dvh max-h-none w-full max-w-none bg-black p-0 text-white backdrop:bg-black open:flex open:flex-col"
      >
        {current ? (
          <>
            <div className="flex items-center gap-2 px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-2">
              <button type="button" onClick={close} className={overlayBtn} aria-label="Fechar">
                <X className="size-5" aria-hidden />
              </button>
              <p data-numeric className="flex-1 text-center text-sm font-semibold text-white/80" aria-live="polite">
                {shown! + 1} de {total}
              </p>
              <a href={`/api/arquivos/foto/${current.id}?baixar=1`} className={overlayBtn} aria-label="Baixar foto">
                <Download className="size-5" aria-hidden />
              </a>
            </div>

            <div
              className="relative flex min-h-0 flex-1 items-center justify-center"
              onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
              onTouchEnd={(e) => {
                if (touchX.current === null) return;
                const dx = e.changedTouches[0].clientX - touchX.current;
                touchX.current = null;
                if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
              }}
            >
              {current.fullUrl ? (
                // eslint-disable-next-line @next/next/no-img-element -- URL temporária do Storage
                <img
                  key={current.id}
                  src={current.fullUrl}
                  alt={current.caption ?? `Foto ${shown! + 1} do álbum ${albumTitle}`}
                  width={current.width ?? undefined}
                  height={current.height ?? undefined}
                  className="animate-in fade-in max-h-full max-w-full object-contain duration-200 motion-reduce:animate-none"
                />
              ) : null}
              {total > 1 ? (
                <>
                  <button type="button" onClick={() => go(-1)} className={cn(overlayBtn, "absolute left-3 hidden sm:grid")} aria-label="Foto anterior">
                    <ChevronLeft className="size-6" aria-hidden />
                  </button>
                  <button type="button" onClick={() => go(1)} className={cn(overlayBtn, "absolute right-3 hidden sm:grid")} aria-label="Próxima foto">
                    <ChevronRight className="size-6" aria-hidden />
                  </button>
                </>
              ) : null}
            </div>

            <div className="mx-auto flex w-full max-w-2xl flex-col gap-2 px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
              {editing ? (
                <form
                  className="flex gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    run(() => updateCaption(current.id, caption), () => setEditing(false));
                  }}
                >
                  <label htmlFor="legenda" className="sr-only">
                    Legenda
                  </label>
                  <input
                    id="legenda"
                    value={caption}
                    onChange={(e) => setCaption(e.target.value)}
                    maxLength={300}
                    autoFocus
                    placeholder="Quem está na foto, o que rolou"
                    className="h-11 min-w-0 flex-1 rounded-xl border border-white/20 bg-white/10 px-3 text-[0.95rem] text-white outline-none placeholder:text-white/50 focus-visible:ring-[3px] focus-visible:ring-white/40"
                  />
                  <Button type="submit" variant="secondary" disabled={pending}>
                    Salvar
                  </Button>
                </form>
              ) : current.caption || current.author ? (
                <p className="text-[0.95rem] leading-relaxed text-pretty">
                  {current.caption}
                  {current.author ? (
                    <span className="text-white/60">
                      {current.caption ? " · " : ""}foto de {current.author}
                    </span>
                  ) : null}
                </p>
              ) : null}

              {staff || canDelete ? (
                <div className="-ml-2 flex flex-wrap gap-1 text-white">
                  {staff ? (
                    <>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-white hover:bg-white/12 hover:text-white"
                        onClick={() => {
                          setCaption(current.caption ?? "");
                          setEditing((v) => !v);
                        }}
                      >
                        <Pencil aria-hidden /> {editing ? "Cancelar" : current.caption ? "Editar legenda" : "Pôr legenda"}
                      </Button>
                      {coverId !== current.id ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={pending}
                          className="text-white hover:bg-white/12 hover:text-white"
                          onClick={() => run(() => setAlbumCover(albumId, current.id))}
                        >
                          <ImageIcon aria-hidden /> Usar como capa
                        </Button>
                      ) : (
                        <span className="inline-flex min-h-9 items-center px-3 text-sm font-semibold text-white/60">Capa do álbum</span>
                      )}
                    </>
                  ) : null}
                  {canDelete ? (
                    confirmDelete ? (
                      <Button size="sm" variant="destructive" disabled={pending} onClick={() => run(() => deletePhoto(current.id), () => setConfirmDelete(false))}>
                        <Trash2 aria-hidden /> Confirmar exclusão
                      </Button>
                    ) : (
                      <Button size="sm" variant="ghost" className="text-red-300 hover:bg-white/12 hover:text-red-200" onClick={() => setConfirmDelete(true)}>
                        <Trash2 aria-hidden /> Excluir
                      </Button>
                    )
                  ) : null}
                </div>
              ) : null}
            </div>
          </>
        ) : null}
      </dialog>
    </>
  );
}
