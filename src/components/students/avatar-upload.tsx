"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, ImageUp, Loader2, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";

const MAX_SIDE = 512;

/** Recorta no centro (quadrado) e reduz para 512px JPEG: upload rápido e foto padronizada no carômetro. */
async function toSquareJpeg(source: CanvasImageSource, width: number, height: number): Promise<Blob> {
  const side = Math.min(width, height);
  const out = Math.min(MAX_SIDE, side);
  const canvas = document.createElement("canvas");
  canvas.width = out;
  canvas.height = out;
  canvas.getContext("2d")!.drawImage(source, (width - side) / 2, (height - side) / 2, side, side, 0, 0, out, out);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Falha ao converter a imagem"))), "image/jpeg", 0.85),
  );
}

/** Celular/tablet: a câmera nativa abre direto pelo <input capture>. */
function isTouchDevice() {
  return typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;
}

/**
 * Foto de perfil: abrir a câmera (celular ou webcam do notebook) ou escolher da galeria.
 * Envia direto para o Storage (pasta do próprio aluno, protegida por RLS)
 * e devolve o caminho num <input hidden name="avatar_path">.
 */
export function AvatarUpload({ userId, initialUrl }: { userId: string; initialUrl?: string | null }) {
  const galleryRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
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

  const busy = status === "uploading";

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-4">
        <div className="bg-muted relative flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-full border">
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element -- prévia local (blob:) ou URL assinada
            <img src={preview} alt="Sua foto de perfil" className="size-full object-cover" />
          ) : (
            <Camera className="text-muted-foreground size-7" aria-hidden />
          )}
          {busy ? (
            <span className="absolute inset-0 flex items-center justify-center bg-black/40">
              <Loader2 className="size-6 animate-spin text-white" aria-hidden />
            </span>
          ) : null}
        </div>
        <div className="flex flex-1 flex-col gap-2">
          <Button type="button" size="sm" onClick={openCamera} disabled={busy}>
            <Camera aria-hidden /> Abrir câmera
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={() => galleryRef.current?.click()} disabled={busy}>
            <ImageUp aria-hidden /> Escolher da galeria
          </Button>
        </div>
      </div>
      <p className={status === "error" ? "text-destructive text-xs" : "text-muted-foreground text-xs"} aria-live="polite">
        {status === "error"
          ? "Não deu certo. Tente de novo ou escolha outra imagem."
          : busy
            ? "Enviando foto..."
            : "Uma foto do rosto, de frente e com boa luz, ajuda a turma a te reconhecer."}
      </p>

      <input ref={galleryRef} type="file" accept="image/*" className="sr-only" onChange={onFile} tabIndex={-1} aria-hidden />
      <input ref={cameraRef} type="file" accept="image/*" capture="user" className="sr-only" onChange={onFile} tabIndex={-1} aria-hidden />
      <input type="hidden" name="avatar_path" value={path} />

      {webcamOpen ? (
        <WebcamDialog
          onClose={() => setWebcamOpen(false)}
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

/** Webcam do notebook/computador: prévia ao vivo e botão para tirar a foto. */
function WebcamDialog({
  onClose,
  onCapture,
  onFallback,
}: {
  onClose: () => void;
  onCapture: (blob: Blob) => void;
  onFallback: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let canceled = false;
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: "user", width: { ideal: 1280 } }, audio: false })
      .then((s) => {
        if (canceled) return s.getTracks().forEach((t) => t.stop());
        stream = s;
        if (videoRef.current) videoRef.current.srcObject = s;
      })
      .catch(() => setError(true));
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      canceled = true;
      stream?.getTracks().forEach((t) => t.stop());
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  async function capture() {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    // Espelha como na prévia, para a foto sair igual ao que a pessoa viu.
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d")!;
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, 0, 0);
    onCapture(await toSquareJpeg(canvas, canvas.width, canvas.height));
  }

  return (
    <div role="dialog" aria-modal="true" aria-label="Tirar foto" className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="bg-background flex w-full max-w-sm flex-col gap-3 rounded-xl p-4 shadow-lg">
        <div className="flex items-center justify-between">
          <p className="font-medium">Tirar foto</p>
          <Button type="button" size="icon" variant="ghost" onClick={onClose} aria-label="Fechar">
            <X aria-hidden />
          </Button>
        </div>
        {error ? (
          <div className="flex flex-col gap-3 text-sm">
            <p>Não conseguimos abrir a câmera. Confira se o navegador tem permissão para usá-la, ou escolha uma foto do computador.</p>
            <Button type="button" variant="outline" onClick={onFallback}>
              <ImageUp aria-hidden /> Escolher arquivo
            </Button>
          </div>
        ) : (
          <>
            <div className="relative aspect-square overflow-hidden rounded-lg bg-black">
              <video ref={videoRef} autoPlay playsInline muted className="size-full -scale-x-100 object-cover" />
              <div className="pointer-events-none absolute inset-6 rounded-full border-2 border-white/60" aria-hidden />
            </div>
            <p className="text-muted-foreground text-center text-xs">Centralize o rosto no círculo.</p>
            <Button type="button" size="lg" onClick={capture}>
              <Camera aria-hidden /> Tirar foto
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
