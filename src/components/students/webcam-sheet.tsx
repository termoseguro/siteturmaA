"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, ImageUp, X } from "lucide-react";

import { toSquareJpeg } from "@/components/students/square-jpeg";
import { Button } from "@/components/ui/button";
import { useSheetDrag } from "@/components/ui/use-sheet-drag";
import { cn } from "@/lib/utils";

const EXIT_MS = 220;

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Webcam do notebook/computador: prévia ao vivo e botão para tirar a foto.
 * Usa <dialog> nativo com showModal(): foco preso, Esc e o "voltar" do Android fecham.
 * No celular (tela estreita) vira uma "bottom sheet" que fecha ao arrastar para baixo;
 * em telas largas, um diálogo centralizado. Animações por transition (interrompíveis)
 * e desligadas com prefers-reduced-motion. A câmera é desligada ao desmontar.
 */
export function WebcamSheet({
  onClose,
  onCapture,
  onFallback,
}: {
  onClose: () => void;
  onCapture: (blob: Blob) => void;
  onFallback: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const closing = useRef(false);
  const finished = useRef(false);
  const [error, setError] = useState(false);
  const [shown, setShown] = useState(false);
  const sheet = useSheetDrag({ onDismiss: () => close() });

  // Abre a câmera uma vez; desliga ao desmontar.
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
    return () => {
      canceled = true;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  // Abre como modal (top layer), anima a entrada, trava a rolagem e leva o foco para dentro.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    const frame = requestAnimationFrame(() => setShown(true));
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    panelRef.current?.querySelector<HTMLElement>("[data-autofocus]")?.focus({ preventScroll: true });
    return () => {
      cancelAnimationFrame(frame);
      document.body.style.overflow = overflow;
    };
  }, []);

  // Se a câmera falhar, o foco vai para a alternativa (escolher arquivo).
  useEffect(() => {
    if (error) panelRef.current?.querySelector<HTMLElement>("[data-autofocus]")?.focus({ preventScroll: true });
  }, [error]);

  /** Avisa o pai uma única vez (ele desmonta o componente e a câmera desliga). */
  function finish() {
    if (finished.current) return;
    finished.current = true;
    onClose();
  }

  /** Fecha com animação de saída; depois fecha o <dialog> (dispara onClose → finish). */
  function close() {
    if (closing.current) return;
    closing.current = true;
    setShown(false);
    window.setTimeout(() => {
      if (dialogRef.current?.open) dialogRef.current.close();
      else finish();
    }, prefersReducedMotion() ? 0 : EXIT_MS);
  }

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
    <dialog
      ref={dialogRef}
      aria-labelledby="webcam-title"
      onCancel={(e) => {
        // Esc / "voltar" do Android: anima a saída em vez de sumir de uma vez.
        // Se o navegador não deixar cancelar, o onClose abaixo cobre.
        e.preventDefault();
        close();
      }}
      onClose={finish}
      className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none items-end justify-center overflow-hidden bg-transparent p-0 backdrop:bg-transparent open:flex sm:items-center sm:p-4"
    >
      <div
        aria-hidden
        onClick={close}
        className={cn(
          "absolute inset-0 bg-black/60 transition-opacity duration-200 motion-reduce:transition-none",
          shown ? "opacity-100" : "opacity-0",
        )}
      />

      {/* Camada externa: segue o dedo. Camada interna: entrada e saída. */}
      <div
        className={cn("relative w-full sm:max-w-sm", !sheet.dragging && "transition-transform duration-200 ease-out motion-reduce:transition-none")}
        style={sheet.style}
      >
        <div
          ref={panelRef}
          className={cn(
            "bg-background text-foreground flex flex-col gap-3 rounded-t-3xl px-4 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-2xl sm:pt-4 sm:pb-4",
            "transition-[translate,opacity] duration-200 ease-out motion-reduce:transition-none",
            shown ? "translate-y-0 opacity-100" : "translate-y-full opacity-100 sm:translate-y-4 sm:opacity-0",
          )}
        >
          {/* Alça + cabeçalho: área de arrasto */}
          <div
            {...sheet.handlers}
            className="-mx-4 cursor-grab touch-none px-4 pt-1 select-none active:cursor-grabbing sm:cursor-auto"
          >
            <span aria-hidden className="bg-muted-foreground/30 mx-auto mb-2 block h-1.5 w-10 rounded-full sm:hidden" />
            <div className="flex items-center justify-between gap-2">
              <p id="webcam-title" className="text-lg font-bold tracking-[-0.02em] text-balance">
                Sorria para a foto
              </p>
              <Button type="button" size="icon" variant="ghost" className="size-11" onClick={close} aria-label="Fechar">
                <X aria-hidden />
              </Button>
            </div>
          </div>

          {error ? (
            <div className="flex flex-col gap-3 pb-1 text-sm">
              <p className="text-pretty">
                Não conseguimos abrir a câmera. Confira se o navegador tem permissão para usá-la, ou escolha uma foto do
                computador.
              </p>
              <Button type="button" variant="outline" className="h-11" onClick={onFallback} data-autofocus>
                <ImageUp aria-hidden /> Escolher arquivo
              </Button>
            </div>
          ) : (
            <>
              <div className="relative aspect-square overflow-hidden rounded-xl bg-black">
                <video ref={videoRef} autoPlay playsInline muted className="size-full -scale-x-100 object-cover" />
                <div className="pointer-events-none absolute inset-6 rounded-full border-2 border-white/60" aria-hidden />
              </div>
              <p className="text-muted-foreground text-center text-xs">Centralize o rosto no círculo.</p>
              <Button type="button" size="lg" className="h-12" onClick={capture} data-autofocus>
                <Camera aria-hidden /> Tirar foto
              </Button>
            </>
          )}
        </div>
      </div>
    </dialog>
  );
}
