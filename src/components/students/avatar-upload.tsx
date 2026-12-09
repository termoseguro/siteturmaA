"use client";

import { useRef, useState } from "react";
import { Camera, Loader2 } from "lucide-react";

import { createClient } from "@/lib/supabase/client";

const MAX_SIDE = 512;

/** Reduz a foto no próprio celular (512px, JPEG) antes de enviar: upload rápido e leve. */
async function resizeImage(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Falha ao converter a imagem"))), "image/jpeg", 0.85),
  );
}

/**
 * Envia a foto direto para o Storage (pasta do próprio aluno, protegida por RLS)
 * e devolve o caminho num <input hidden name="avatar_path">.
 */
export function AvatarUpload({ userId, initialUrl }: { userId: string; initialUrl?: string | null }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(initialUrl ?? null);
  const [path, setPath] = useState("");
  const [status, setStatus] = useState<"idle" | "uploading" | "error">("idle");

  async function onChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setStatus("error");
      return;
    }
    setStatus("uploading");
    try {
      const blob = await resizeImage(file);
      const objectPath = `${userId}/avatar-${Date.now()}.jpg`;
      const { error } = await createClient()
        .storage.from("avatars")
        .upload(objectPath, blob, { contentType: "image/jpeg", upsert: true });
      if (error) throw error;
      setPreview(URL.createObjectURL(blob));
      setPath(objectPath);
      setStatus("idle");
    } catch {
      setStatus("error");
    }
  }

  return (
    <div className="flex items-center gap-4">
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className="bg-muted relative flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-full border"
        aria-label="Escolher foto de perfil"
      >
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element -- prévia local (blob:) ou URL assinada
          <img src={preview} alt="" className="size-full object-cover" />
        ) : (
          <Camera className="text-muted-foreground size-7" aria-hidden />
        )}
        {status === "uploading" ? (
          <span className="absolute inset-0 flex items-center justify-center bg-black/40">
            <Loader2 className="size-6 animate-spin text-white" aria-hidden />
          </span>
        ) : null}
      </button>
      <div className="flex flex-col gap-1 text-sm">
        <button type="button" onClick={() => inputRef.current?.click()} className="text-primary text-left font-medium">
          {preview ? "Trocar foto" : "Adicionar foto"}
        </button>
        <p className="text-muted-foreground text-xs">
          {status === "error" ? "Não deu certo. Tente outra imagem." : "Uma foto do rosto ajuda a turma a te reconhecer."}
        </p>
      </div>
      <input ref={inputRef} type="file" accept="image/*" className="sr-only" onChange={onChange} tabIndex={-1} />
      <input type="hidden" name="avatar_path" value={path} />
    </div>
  );
}
