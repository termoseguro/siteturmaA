"use client";

import { useRef, useState } from "react";
import { Camera, ImageUp, Loader2, UserRound } from "lucide-react";

import { Tape } from "@/components/brand/paper-card";
import { Polaroid } from "@/components/brand/polaroid";
import { toSquareJpeg } from "@/components/students/square-jpeg";
import { WebcamSheet } from "@/components/students/webcam-sheet";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

/** Celular/tablet: a câmera nativa abre direto pelo <input capture>. */
function isTouchDevice() {
  return typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;
}

/**
 * Foto de perfil em formato polaroid: abrir a câmera (celular ou webcam do notebook)
 * ou escolher da galeria. Envia direto para o Storage (pasta do próprio aluno,
 * protegida por RLS) e devolve o caminho num <input hidden name="avatar_path">.
 */
export function AvatarUpload({
  userId,
  initialUrl,
  caption,
  onPhotoChange,
}: {
  userId: string;
  initialUrl?: string | null;
  /** Legenda escrita na polaroid (ex.: apelido digitado no formulário). */
  caption?: string;
  /** Avisa o formulário quando existe uma foto (para o indicador de progresso). */
  onPhotoChange?: (hasPhoto: boolean) => void;
}) {
  const galleryRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const cameraButtonRef = useRef<HTMLButtonElement>(null);
  const [preview, setPreview] = useState<string | null>(initialUrl ?? null);
  const [path, setPath] = useState("");
  const [status, setStatus] = useState<"idle" | "uploading" | "error">("idle");
  const [webcamOpen, setWebcamOpen] = useState(false);

  async function upload(blob: Blob) {
    setStatus("uploading");
    try {
      const objectPath = `${userId}/avatar-${Date.now()}.jpg`;
      const { error } = await createClient()
        .storage.from("avatars")
        .upload(objectPath, blob, { contentType: "image/jpeg", upsert: true });
      if (error) throw error;
      setPreview(URL.createObjectURL(blob));
      setPath(objectPath);
      setStatus("idle");
      onPhotoChange?.(true);
    } catch {
      setStatus("error");
    }
  }

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setStatus("error");
      return;
    }
    try {
      const bitmap = await createImageBitmap(file);
      await upload(await toSquareJpeg(bitmap, bitmap.width, bitmap.height));
    } catch {
      setStatus("error");
    }
  }

  function openCamera() {
    if (isTouchDevice() || !navigator.mediaDevices?.getUserMedia) cameraRef.current?.click();
    else setWebcamOpen(true);
  }

  function closeWebcam() {
    setWebcamOpen(false);
    // Devolve o foco para quem abriu a câmera.
    requestAnimationFrame(() => cameraButtonRef.current?.focus());
  }

  const busy = status === "uploading";
  const fromGoogle = Boolean(initialUrl) && !path;

  return (
    <div className="flex flex-col items-center gap-5">
      <div className="group relative">
        <Polaroid
          tilt="left"
          caption={<span className="text-2xl">{caption || <span className="text-muted-foreground">sua legenda aqui</span>}</span>}
          className="w-56 p-3 pb-4 group-hover:rotate-0 group-active:scale-[0.98] motion-reduce:transition-none sm:w-64"
        >
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element -- prévia local (blob:) ou URL assinada
            <img src={preview} alt="Sua foto de perfil" className="size-full object-cover" />
          ) : (
            <span className="text-muted-foreground flex size-full flex-col items-center justify-center gap-2">
              <UserRound className="size-16 opacity-40" strokeWidth={1.25} aria-hidden />
              <span className="text-xs font-medium">Toque para tirar a foto</span>
            </span>
          )}
          {busy ? (
            <span className="absolute inset-0 flex items-center justify-center bg-black/40">
              <Loader2 className="size-8 animate-spin text-white motion-reduce:animate-none" aria-hidden />
            </span>
          ) : null}
        </Polaroid>
        <Tape className="z-10" />
        {/* A polaroid inteira é um alvo de toque (teclado e leitor de tela usam os botões abaixo). */}
        <button
          type="button"
          onClick={openCamera}
          disabled={busy}
          tabIndex={-1}
          aria-hidden
          className="absolute inset-0 cursor-pointer rounded-sm outline-none disabled:cursor-default"
        />
      </div>

      <div className="grid w-full max-w-xs grid-cols-2 gap-2">
        <Button ref={cameraButtonRef} type="button" className="h-11" onClick={openCamera} disabled={busy}>
          <Camera aria-hidden /> {preview ? "Nova foto" : "Tirar foto"}
        </Button>
        <Button type="button" variant="outline" className="h-11" onClick={() => galleryRef.current?.click()} disabled={busy}>
          <ImageUp aria-hidden /> Galeria
        </Button>
      </div>

      <p
        className={cn("max-w-xs text-center text-xs text-pretty", status === "error" ? "text-destructive font-medium" : "text-muted-foreground")}
        aria-live="polite"
      >
        {status === "error"
          ? "Não deu certo. Tente de novo ou escolha outra imagem."
          : busy
            ? "Revelando sua foto..."
            : path
              ? "Ficou ótima! Se quiser, tire outra."
              : fromGoogle
                ? "Usamos a foto da sua conta Google. Quer trocar por uma mais recente?"
                : "De frente, com boa luz: assim a turma te reconhece no corredor."}
      </p>

      <input ref={galleryRef} type="file" accept="image/*" className="sr-only" onChange={onFile} tabIndex={-1} aria-hidden />
      <input ref={cameraRef} type="file" accept="image/*" capture="user" className="sr-only" onChange={onFile} tabIndex={-1} aria-hidden />
      <input type="hidden" name="avatar_path" value={path} />

      {webcamOpen ? (
        <WebcamSheet
          onClose={closeWebcam}
          onFallback={() => {
            setWebcamOpen(false);
            galleryRef.current?.click();
          }}
          onCapture={async (blob) => {
            setWebcamOpen(false);
            await upload(blob);
          }}
        />
      ) : null}
    </div>
  );
}
