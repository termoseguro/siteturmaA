import * as React from "react";

import { cn } from "@/lib/utils";

/** Bloco "carregando" que imita a forma do conteúdo. Use com tamanhos explícitos (h-4 w-32...). */
function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      aria-hidden
      className={cn("bg-foreground/[0.07] animate-pulse rounded-lg motion-reduce:animate-none", className)}
      {...props}
    />
  );
}

/** Envolve um conjunto de skeletons e anuncia o carregamento para leitores de tela. */
function SkeletonGroup({
  label = "Carregando…",
  className,
  children,
  ...props
}: React.ComponentProps<"div"> & { label?: string }) {
  return (
    <div role="status" aria-busy="true" className={className} {...props}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}

export { Skeleton, SkeletonGroup };
