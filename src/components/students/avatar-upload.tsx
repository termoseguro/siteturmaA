"use client";

import { useRef, useState } from "react";
import { Camera, ImageUp, Loader2, UserRound } from "lucide-react";

import { toSquareJpeg } from "@/components/students/square-jpeg";
import { WebcamSheet } from "@/components/students/webcam-sheet";
import { avatarGradient, initials } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

/** Celular/tablet: a câmera nativa abre direto pelo <input capture>. */
function isTouchDevice() {
  return typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;
}

/**
 * Foto de perfil num avatar grande: abrir a câmera (celular ou webcam do notebook)
 * ou escolher da galeria. Envia direto para o Storage (pasta do próprio aluno,
 * protegida por RLS) e devolve o caminho num <input hidden name="avatar_path">.
 */
export function AvatarUpload({
  userId,
  initialUrl,
  caption,
  initialSource = "google",
  onPhotoChange,
}: {
  userId: string;
  initialUrl?: string | null;
  /** Nome mostrado abaixo da foto (ex.: apelido digitado no formulário); vira as iniciais sem foto. */
  caption?: string;
  /** De onde veio a foto inicial: conta Google (cadastro) ou a foto atual (editar perfil). */
  initialSource?: "google" | "current";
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
  const fromInitial = Boolean(initialUrl) && !path;
  const name = caption?.trim() ?? "";

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="relative">
        {/* O avatar inteiro é um alvo de toque (teclado e leitor de tela usam os botões abaixo). */}
        <button
          type="button"
          onClick={openCamera}
          disabled={busy}
          tabIndex={-1}
          aria-hidden
          className="group pressable relative grid size-36 cursor-pointer place-items-center overflow-hidden rounded-full text-5xl font-extrabold tracking-tight text-white shadow-elevated ring-4 ring-background outline-none disabled:cursor-default sm:size-40"
          style={name ? { backgroundImage: avatarGradient(name) } : undefined}
        >
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element -- prévia local (blob:) ou URL assinada
            <img src={preview} alt="" className="absolute inset-0 size-full object-cover" />
          ) : name ? (
            <span>{initials(name)}</span>
          ) : (
            <span className="bg-brand-soft text-primary absolute inset-0 grid place-items-center">
              <UserRound className="size-14" strokeWidth={1.5} />
            </span>
          )}
          {busy ? (
            <span className="absolute inset-0 grid place-items-center bg-black/45">
              <Loader2 className="size-8 animate-spin text-white motion-reduce:animate-none" />
            </span>
          ) : null}
        </button>
        <span
          aria-hidden
          className="bg-primary text-primary-foreground ring-background pointer-events-none absolute right-1 bottom-1 grid size-10 place-items-center rounded-full ring-4"
        >
          <Camera className="size-[1.1rem]" strokeWidth={2.2} />
        </span>
      </div>

      {preview ? <span className="sr-only">Sua foto de perfil está escolhida.</span> : null}

      <div className="grid w-full max-w-xs grid-cols-2 gap-2">
        <Button ref={cameraButtonRef} type="button" variant="secondary" onClick={openCamera} disabled={busy}>
          <Camera aria-hidden /> {preview ? "Nova foto" : "Tirar foto"}
        </Button>
        <Button type="button" variant="outline" onClick={() => galleryRef.current?.click()} disabled={busy}>
          <ImageUp aria-hidden /> Galeria
        </Button>
      </div>

      <p
        className={cn("max-w-xs text-center text-[0.8rem] text-pretty", status === "error" ? "text-destructive font-medium" : "text-muted-foreground")}
        aria-live="polite"
      >
        {status === "error"
          ? "Não deu certo. Tente de novo ou escolha outra imagem."
          : busy
            ? "Enviando sua foto..."
            : path
              ? "Ficou ótima! Se quiser, tire outra."
              : fromInitial
                ? initialSource === "google"
                  ? "Usamos a foto da sua conta Google. Quer trocar por uma mais recente?"
                  : "Toque na foto para trocar."
                : "De frente e com boa luz: assim a turma te reconhece no corredor."}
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
