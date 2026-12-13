"use client";

import { useOptimistic, useTransition } from "react";
import { ThumbsUp } from "lucide-react";

import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { setItemSupport } from "@/server/actions/meetings";

/** "Quero discutir" (+1) num item da pauta ou numa sugestão. */
export function ItemSupportButton({
  itemId,
  supported,
  count,
  disabled,
}: {
  itemId: string;
  supported: boolean;
  count: number;
  disabled?: boolean;
}) {
  const [, startTransition] = useTransition();
  const [state, setState] = useOptimistic({ supported, count });

  function toggle() {
    const next = !state.supported;
    startTransition(async () => {
      setState({ supported: next, count: Math.max(0, state.count + (next ? 1 : -1)) });
      const res = await setItemSupport(itemId, next);
      if (!res.ok) toast.error(res.message ?? "Não foi possível registrar seu apoio. Tente de novo.");
    });
  }

  if (disabled) {
    return (
      <span className="text-muted-foreground inline-flex items-center gap-1.5 text-sm font-semibold tabular-nums">
        <ThumbsUp className="size-4" aria-hidden />
        {count} <span className="sr-only">apoios</span>
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={state.supported}
      aria-label={`${state.supported ? "Tirar apoio" : "Apoiar"} (${state.count} apoios)`}
      className={cn(
        "focus-visible:ring-ring/40 inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm font-semibold transition-colors outline-none focus-visible:ring-[3px]",
        state.supported ? "border-primary bg-primary text-primary-foreground" : "bg-card text-foreground/80 hover:text-foreground",
      )}
    >
      <ThumbsUp className={cn("size-4", state.supported && "fill-current")} aria-hidden />
      <span data-numeric className="tabular-nums">
        {state.count}
      </span>
    </button>
  );
}
