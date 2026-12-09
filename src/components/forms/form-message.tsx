import type { ActionState } from "@/lib/forms";
import { cn } from "@/lib/utils";

export function FormMessage({ state }: { state: ActionState }) {
  if (!state.message) return null;
  return (
    <p
      role={state.ok ? "status" : "alert"}
      aria-live="polite"
      className={cn(
        "rounded-md px-3 py-2 text-sm",
        state.ok ? "bg-secondary text-secondary-foreground" : "bg-destructive/10 text-destructive",
      )}
    >
      {state.message}
    </p>
  );
}
