"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ImagePlus, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { PHOTO_MAX_BYTES, PHOTO_MAX_SIDE, PHOTOS_PER_BATCH, THUMB_MAX_SIDE } from "@/lib/photos";
import { createClient } from "@/lib/supabase/client";
import { toast } from "@/lib/toast";
import { addPhotos, discardUploads, type UploadedPhoto } from "@/server/actions/photos";

/** Redesenha a imagem com no máximo `maxSide` px no maior lado, em JPEG. */
function toJpeg(bitmap: ImageBitmap, maxSide: number, quality: number): Promise<{ blob: Blob; width: number; height: number }> {
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve({ blob: b, width: canvas.width, height: canvas.height }) : reject(new Error("Falha ao converter"))),
      "image/jpeg",
      quality,
    ),
  );
}

/**
 * Envia várias fotos de uma vez: o navegador comprime cada uma (foto até 2048px e
 * miniatura de 640px, em JPEG), sobe para o Storage na pasta do aluno dentro do álbum
 * e só então registra tudo numa chamada. Fotos de aluno entram em revisão.
 */
export function PhotoUploader({ albumId, userId, staff }: { albumId: string; userId: string; staff: boolean }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);

  async function onFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const all = [...(e.target.files ?? [])].filter((f) => f.type.startsWith("image/") || /\.(jpe?g|png|webp|heic|heif)$/i.test(f.name));
    e.target.value = "";
    if (all.length === 0) return;
    const files = all.slice(0, PHOTOS_PER_BATCH);
    if (all.length > files.length) toast({ title: `Vamos enviar as primeiras ${PHOTOS_PER_BATCH}. Mande o resto depois.` });

    const supabase = createClient();
    const uploaded: UploadedPhoto[] = [];
    let failed = 0;
    let done = 0;
    setProgress({ done: 0, total: files.length });

    // Três por vez: rápido no Wi-Fi sem travar o celular.
    const queue = [...files];
    async function worker() {
      for (let file = queue.shift(); file; file = queue.shift()) {
        try {
          const bitmap = await createImageBitmap(file);
          const full = await toJpeg(bitmap, PHOTO_MAX_SIDE, 0.85);
          const thumb = await toJpeg(bitmap, THUMB_MAX_SIDE, 0.78);
          bitmap.close();
          if (full.blob.size > PHOTO_MAX_BYTES) throw new Error("Grande demais");
          const name = crypto.randomUUID();
          const filePath = `${albumId}/${userId}/${name}.jpg`;
          const thumbPath = `${albumId}/${userId}/${name}_t.jpg`;
          const up1 = await supabase.storage.from("photos").upload(filePath, full.blob, { contentType: "image/jpeg" });
          if (up1.error) throw up1.error;
          const up2 = await supabase.storage.from("photos").upload(thumbPath, thumb.blob, { contentType: "image/jpeg" });
          if (up2.error) {
            await supabase.storage.from("photos").remove([filePath]);
            throw up2.error;
          }
          uploaded.push({ file_path: filePath, thumb_path: thumbPath, width: full.width, height: full.height, file_size: full.blob.size });
        } catch {
          failed++;
        }
        done++;
        setProgress({ done, total: files.length });
      }
    }
    await Promise.all([worker(), worker(), worker()]);

    if (uploaded.length > 0) {
      const res = await addPhotos(albumId, uploaded);
      if (res.ok) {
        toast.success(res.message ?? "Fotos enviadas.");
        router.refresh();
      } else {
        await discardUploads(uploaded.flatMap((u) => [u.file_path, u.thumb_path]));
        toast.error(res.message ?? "Não foi possível salvar as fotos.");
      }
    }
    if (failed > 0) {
      toast.error(
        failed === 1 ? "Uma foto não pôde ser enviada. Tente de novo ou use outra imagem." : `${failed} fotos não puderam ser enviadas. Tente de novo.`,
      );
    }
    setProgress(null);
  }

  const busy = progress !== null;
  return (
    <div className="flex flex-col gap-1.5">
      <Button type="button" variant={staff ? "default" : "outline"} disabled={busy} onClick={() => inputRef.current?.click()} className="self-start">
        {busy ? <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden /> : <ImagePlus aria-hidden />}
        {busy ? (
          <span data-numeric>
            Enviando {progress.done} de {progress.total}
          </span>
        ) : staff ? (
          "Adicionar fotos"
        ) : (
          "Enviar fotos"
        )}
      </Button>
      <span aria-live="polite" className="sr-only">
        {busy ? `Enviando foto ${progress.done} de ${progress.total}` : ""}
      </span>
      {!staff ? (
        <p className="text-muted-foreground text-xs text-pretty">
          Até {PHOTOS_PER_BATCH} por vez. A representação confere antes de aparecer para a turma.
        </p>
      ) : null}
      <input ref={inputRef} type="file" accept="image/*" multiple className="sr-only" tabIndex={-1} onChange={onFiles} />
    </div>
  );
}
