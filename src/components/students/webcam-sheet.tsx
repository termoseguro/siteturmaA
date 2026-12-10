"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, ImageUp, X } from "lucide-react";

import { toSquareJpeg } from "@/components/students/square-jpeg";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Arrastou mais que isso (px) ou rápido o bastante (px/ms): fecha. */
const DISMISS_DISTANCE = 120;
const DISMISS_VELOCITY = 0.6;
const EXIT_MS = 220;

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Webcam do notebook/computador: prévia ao vivo e botão para tirar a foto.
 * No celular (tela estreita) vira uma "bottom sheet" que fecha ao arrastar para baixo;
 * em telas largas, um diálogo centralizado. Animações por transition (interrompíveis)
 * e desligadas com prefers-reduced-motion.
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
  const panelRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ startY: number; lastY: number; lastT: number; velocity: number } | null>(null);
  const closing = useRef(false);
  const [error, setError] = useState(false);
  const [shown, setShown] = useState(false);
  const [offset, setOffset] = useState(0);
  const [dragging, setDragging] = useState(false);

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

  // Entrada animada, trava a rolagem da página e leva o foco para dentro.
  useEffect(() => {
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

  function close() {
    if (closing.current) return;
    closing.current = true;
    setShown(false);
    window.setTimeout(onClose, prefersReducedMotion() ? 0 : EXIT_MS);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") {
      e.stopPropagation();
      close();
      return;
    }
    // Mantém o Tab dentro do diálogo.
    if (e.key !== "Tab" || !panelRef.current) return;
    const items = panelRef.current.querySelectorAll<HTMLElement>("button:not([disabled]), [href], [tabindex]:not([tabindex='-1'])");
    if (items.length === 0) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  function onPointerDown(e: React.PointerEvent) {
    if (e.button !== 0 || (e.target as HTMLElement).closest("button")) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { startY: e.clientY, lastY: e.clientY, lastT: e.timeStamp, velocity: 0 };
    setDragging(true);
  }

  function onPointerMove(e: React.PointerEvent) {
    const d = drag.current;
    if (!d) return;
    const dt = Math.max(1, e.timeStamp - d.lastT);
    d.velocity = (e.clientY - d.lastY) / dt;
    d.lastY = e.clientY;
    d.lastT = e.timeStamp;
    const dy = e.clientY - d.startY;
    // Para cima, resiste (efeito elástico); para baixo, acompanha o dedo.
    setOffset(dy > 0 ? dy : dy / 4);
  }

  function onPointerUp() {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    setDragging(false);
    const dy = d.lastY - d.startY;
    if (dy > DISMISS_DISTANCE || d.velocity > DISMISS_VELOCITY) close();
    else setOffset(0);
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
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="webcam-title"
      onKeyDown={onKeyDown}
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4"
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
        className={cn("relative w-full sm:max-w-sm", !dragging && "transition-transform duration-200 ease-out motion-reduce:transition-none")}
        style={offset ? { transform: `translateY(${offset}px)` } : undefined}
      >
        <div
          ref={panelRef}
          className={cn(
            "bg-background flex flex-col gap-3 rounded-t-3xl px-4 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-2xl sm:pt-4 sm:pb-4",
            "transition-[translate,opacity] duration-200 ease-out motion-reduce:transition-none",
            shown ? "translate-y-0 opacity-100" : "translate-y-full opacity-100 sm:translate-y-4 sm:opacity-0",
          )}
        >
          {/* Alça + cabeçalho: área de arrasto */}
          <div
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            className="-mx-4 cursor-grab touch-none px-4 pt-1 select-none active:cursor-grabbing"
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
    </div>
  );
}
