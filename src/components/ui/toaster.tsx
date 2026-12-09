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
      className="pointer-events-none fixed inset-x-0 bottom-0 z-[60] flex flex-col items-center gap-2 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:items-end"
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
        "bg-foreground text-background pointer-events-auto relative w-full max-w-sm overflow-hidden rounded-lg shadow-lg",
        "animate-in fade-in slide-in-from-bottom-2 duration-200",
      )}
    >
      <div className="flex items-start gap-3 py-3 pr-2 pl-4">
        <Icon
          className={cn("mt-0.5 size-4 shrink-0", toast.variant === "error" ? "text-destructive" : "opacity-70")}
          aria-hidden
        />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium">{toast.title}</p>
          {toast.description ? <p className="mt-0.5 text-xs opacity-75">{toast.description}</p> : null}
        </div>
        {toast.action ? (
          <button
            type="button"
            onClick={() => {
              toast.action?.onClick();
              dismissToast(toast.id);
            }}
            className="hover:bg-background/15 focus-visible:ring-background/50 -my-1 shrink-0 rounded-md px-2.5 py-1.5 text-sm font-semibold underline-offset-4 outline-none hover:underline focus-visible:ring-2"
          >
            {toast.action.label}
          </button>
        ) : null}
        <button
          type="button"
          onClick={() => dismissToast(toast.id)}
          className="hover:bg-background/15 -my-1 shrink-0 rounded-md p-1.5 opacity-70 hover:opacity-100"
          aria-label="Fechar notificação"
        >
          <X className="size-4" aria-hidden />
        </button>
      </div>
      {toast.duration ? (
        <div
          aria-hidden
          className="bg-background/40 absolute inset-x-0 bottom-0 h-0.5 origin-left"
          style={{
            animation: `toast-countdown ${toast.duration}ms linear forwards`,
            animationPlayState: paused ? "paused" : "running",
          }}
        />
      ) : null}
    </div>
  );
}
