"use client";

import { useOptimistic, useTransition } from "react";
import { ThumbsUp } from "lucide-react";

import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { setSupport } from "@/server/actions/demands";

/** "Eu também" (+1) num pedido à coordenação, com resposta imediata. */
export function SupportButton({ demandId, supported, count }: { demandId: string; supported: boolean; count: number }) {
  const [, startTransition] = useTransition();
  const [state, setState] = useOptimistic({ supported, count });

  function toggle() {
    const next = !state.supported;
    startTransition(async () => {
      setState({ supported: next, count: Math.max(0, state.count + (next ? 1 : -1)) });
      const res = await setSupport(demandId, next);
      if (!res.ok) toast.error(res.message ?? "Não foi possível registrar seu apoio. Confira sua internet e tente de novo.");
    });
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={state.supported}
      className={cn(
        "focus-visible:ring-ring/40 inline-flex h-10 items-center gap-1.5 rounded-full border px-3.5 text-sm font-semibold transition-colors outline-none focus-visible:ring-[3px]",
        state.supported ? "border-primary bg-primary text-primary-foreground" : "bg-card text-foreground/80 hover:text-foreground",
      )}
    >
      <ThumbsUp className={cn("size-4", state.supported && "fill-current")} aria-hidden />
      {state.supported ? "Apoiando" : "Eu também"}
      <span data-numeric className={cn("tabular-nums", state.supported ? "text-primary-foreground/80" : "text-muted-foreground")}>
        {state.count}
      </span>
    </button>
  );
}
