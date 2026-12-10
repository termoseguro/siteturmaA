"use client";

import { useRef, useState } from "react";
import { Camera, ImagePlus, Loader2, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";

const MAX_SIDE = 1280;

/** Reduz para no máximo 1280px no maior lado, em JPEG: upload rápido pelo 4G. */
async function toJpeg(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Falha ao converter a imagem"))), "image/jpeg", 0.82),
  );
}

/**
 * Uma foto (anúncio ou post do mural): câmera ou galeria. Sobe direto para o Storage, na pasta
 * do próprio aluno (RLS), e devolve o caminho em <input hidden name="photo_path">.
 */
export function PhotoPicker({
  userId,
  initialUrl,
  bucket = "classifieds",
  compact = false,
  folder,
  label = "Foto",
}: {
  userId: string;
  initialUrl?: string | null;
  /** Bucket privado do Storage (pasta do próprio aluno). */
  bucket?: "classifieds" | "posts" | "board" | "partners" | "funds";
  /** Pasta no bucket (padrão: id do aluno). Vaquinhas usam "{vaquinha}/{aluno}" ou "{vaquinha}/expenses". */
  folder?: string;
  /** Rótulo acima dos botões. */
  label?: string;
  /** Sem o rótulo "Foto (opcional)" e com botões menores (ex.: compositor do mural). */
  compact?: boolean;
}) {
  const galleryRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(initialUrl ?? null);
  const [path, setPath] = useState("");
  const [removed, setRemoved] = useState(false);
  const [status, setStatus] = useState<"idle" | "uploading" | "error">("idle");

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setStatus("error");
      return;
    }
    setStatus("uploading");
    try {
      const blob = await toJpeg(file);
      const objectPath = `${folder ?? userId}/${crypto.randomUUID()}.jpg`;
      const { error } = await createClient()
        .storage.from(bucket)
        .upload(objectPath, blob, { contentType: "image/jpeg" });
      if (error) throw error;
      setPreview(URL.createObjectURL(blob));
      setPath(objectPath);
      setRemoved(false);
      setStatus("idle");
    } catch {
      setStatus("error");
    }
  }

  function remove() {
    setPreview(null);
    setPath("");
    setRemoved(true);
  }

  const busy = status === "uploading";

  return (
    <div className="flex flex-col gap-2">
      {compact ? null : (
        <span className="text-foreground/90 text-sm font-semibold">
          {label} <span className="text-muted-foreground text-xs font-normal">(opcional)</span>
        </span>
      )}
      <input type="hidden" name="photo_path" value={path} />
      {removed ? <input type="hidden" name="remove_photo" value="on" /> : null}

      {preview ? (
        <div className="squircle relative overflow-hidden rounded-2xl border">
          {/* eslint-disable-next-line @next/next/no-img-element -- URL temporária do Storage ou blob local */}
          <img src={preview} alt={label} className="aspect-[4/3] w-full object-cover" />
          <Button
            type="button"
            size="icon"
            variant="secondary"
            onClick={remove}
            disabled={busy}
            className="absolute top-2 right-2 shadow-card"
            aria-label="Remover foto"
          >
            <X aria-hidden />
          </Button>
        </div>
      ) : null}

      <div className={compact ? "flex gap-2" : "grid grid-cols-2 gap-2"}>
        <Button type="button" variant="outline" size={compact ? "sm" : "default"} disabled={busy} onClick={() => cameraRef.current?.click()}>
          {busy ? <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden /> : <Camera aria-hidden />}
          Câmera
        </Button>
        <Button type="button" variant="outline" size={compact ? "sm" : "default"} disabled={busy} onClick={() => galleryRef.current?.click()}>
          <ImagePlus aria-hidden />
          {preview ? "Trocar foto" : "Galeria"}
        </Button>
      </div>
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="sr-only" tabIndex={-1} onChange={onFile} />
      <input ref={galleryRef} type="file" accept="image/*" className="sr-only" tabIndex={-1} onChange={onFile} />
      {status === "error" ? (
        <p role="alert" className="text-destructive text-xs font-medium">
          Não foi possível enviar a foto. Tente outra imagem.
        </p>
      ) : null}
    </div>
  );
}
