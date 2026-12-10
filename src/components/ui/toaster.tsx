"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { CheckCircle2, CircleAlert, Info, X } from "lucide-react";

import { dismissToast, getServerToasts, getToasts, subscribeToasts, type Toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

/**
 * Área de toasts. Monte uma vez por layout (ex.: src/app/admin/layout.tsx).
 * Para disparar: `import { toast } from "@/lib/toast"`.
 */
export function Toaster() {
  const toasts = useSyncExternalStore(subscribeToasts, getToasts, getServerToasts);

  return (
    <section
      aria-label="Notificações"
      aria-live="polite"
      className={cn(
        // Celular: no topo, como notificação do sistema (não briga com a bottom nav).
        "pointer-events-none fixed inset-x-0 top-0 z-[60] flex flex-col items-center gap-2 p-3 pt-[max(0.75rem,env(safe-area-inset-top))]",
        // Telas maiores: canto inferior direito.
        "sm:top-auto sm:bottom-0 sm:items-end sm:p-4 sm:pb-[max(1rem,env(safe-area-inset-bottom))]",
      )}
    >
      {/* Barra de tempo: keyframes locais para não depender do CSS global. */}
      <style>{`@keyframes toast-countdown{from{transform:scaleX(1)}to{transform:scaleX(0)}}`}</style>
      {toasts.map((t) => (
        <ToastItem key={t.id + t.createdAt} toast={t} />
      ))}
    </section>
  );
}

const ICONS = {
  default: Info,
  success: CheckCircle2,
  error: CircleAlert,
} as const;

function ToastItem({ toast }: { toast: Toast }) {
  const [paused, setPaused] = useState(false);
  const remaining = useRef(toast.duration);
  const startedAt = useRef(0);

  useEffect(() => {
    if (!toast.duration || paused) return;
    startedAt.current = Date.now();
    const timer = window.setTimeout(() => dismissToast(toast.id), remaining.current);
    return () => {
      window.clearTimeout(timer);
      remaining.current -= Date.now() - startedAt.current;
    };
  }, [toast.id, toast.duration, paused]);

  const Icon = ICONS[toast.variant];

  return (
    <div
      role={toast.variant === "error" ? "alert" : "status"}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className={cn(
        "glass text-popover-foreground shadow-elevated pointer-events-auto relative w-full max-w-sm overflow-hidden rounded-2xl border",
        "animate-in fade-in zoom-in-95 slide-in-from-top-3 sm:slide-in-from-bottom-3 duration-300 ease-(--ease-out-soft) motion-reduce:animate-none",
      )}
    >
      <div className="flex items-start gap-3 py-3 pr-2 pl-3.5">
        <span
          className={cn(
            "grid size-7 shrink-0 place-items-center rounded-full",
            toast.variant === "error"
              ? "bg-destructive/14 text-destructive"
              : toast.variant === "success"
                ? "bg-success/14 text-success"
                : "bg-primary/12 text-primary",
          )}
        >
          <Icon className="size-4" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="pt-1 text-sm font-semibold">{toast.title}</p>
          {toast.description ? <p className="text-muted-foreground mt-0.5 text-xs">{toast.description}</p> : null}
        </div>
        {toast.action ? (
          <button
            type="button"
            onClick={() => {
              toast.action?.onClick();
              dismissToast(toast.id);
            }}
            className="text-primary hover:bg-primary/10 focus-visible:ring-ring/40 shrink-0 rounded-lg px-2.5 py-1.5 text-sm font-semibold outline-none focus-visible:ring-2"
          >
            {toast.action.label}
          </button>
        ) : null}
        <button
          type="button"
          onClick={() => dismissToast(toast.id)}
          className="text-muted-foreground hover:bg-accent hover:text-foreground grid size-8 shrink-0 place-items-center rounded-full transition-colors"
          aria-label="Fechar notificação"
        >
          <X className="size-4" aria-hidden />
        </button>
      </div>
      {toast.duration ? (
        <div
          aria-hidden
          className="bg-primary/40 absolute inset-x-0 bottom-0 h-0.5 origin-left"
          style={{
            animation: `toast-countdown ${toast.duration}ms linear forwards`,
            animationPlayState: paused ? "paused" : "running",
          }}
        />
      ) : null}
    </div>
  );
}
