import { CircleAlert, CircleCheck } from "lucide-react";

import type { ActionState } from "@/lib/forms";
import { cn } from "@/lib/utils";

export function FormMessage({ state, className }: { state: ActionState; className?: string }) {
  if (!state.message) return null;
  const Icon = state.ok ? CircleCheck : CircleAlert;
  return (
    <p
      role={state.ok ? "status" : "alert"}
      aria-live="polite"
      className={cn(
        "squircle flex items-start gap-2 rounded-xl px-3.5 py-3 text-sm font-medium text-pretty",
        state.ok ? "bg-success/12 text-success" : "bg-destructive/10 text-destructive",
        className,
      )}
    >
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>{state.message}</span>
    </p>
  );
}
