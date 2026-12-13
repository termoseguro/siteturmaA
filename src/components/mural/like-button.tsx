"use client";

import { useOptimistic, useTransition } from "react";
import { Heart } from "lucide-react";

import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { setLike } from "@/server/actions/mural";

/** Curtir com resposta imediata (otimista); desfaz se o servidor recusar. */
export function LikeButton({ postId, liked, count }: { postId: string; liked: boolean; count: number }) {
  const [, startTransition] = useTransition();
  const [state, setState] = useOptimistic({ liked, count });

  function toggle() {
    const next = !state.liked;
    startTransition(async () => {
      setState({ liked: next, count: Math.max(0, state.count + (next ? 1 : -1)) });
      const res = await setLike(postId, next);
      if (!res.ok) toast.error(res.message ?? "Não deu para curtir agora.");
    });
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={state.liked}
      aria-label={`${state.liked ? "Descurtir" : "Curtir"} (${state.count} ${state.count === 1 ? "curtida" : "curtidas"})`}
      className={cn(
        "focus-visible:ring-ring/40 inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-semibold transition-colors outline-none focus-visible:ring-[3px]",
        state.liked ? "text-[oklch(0.58_0.21_15)] dark:text-highlight" : "text-muted-foreground hover:text-foreground",
      )}
    >
      <Heart
        className={cn(
          "size-5 transition-transform duration-200 ease-(--ease-out-soft) motion-reduce:transition-none",
          state.liked && "scale-110 fill-current",
        )}
        aria-hidden
      />
      <span data-numeric>{state.count > 0 ? state.count : ""}</span>
    </button>
  );
}
