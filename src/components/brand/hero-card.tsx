import type * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Cartão herói em gradiente da marca (violeta → magenta → coral), texto branco.
 * Um por tela, no topo: é o "momento" da página (contador, próximo compromisso).
 * Para blocos dentro dele, use `HeroInset` (vidro claro sobre o gradiente).
 */
export function HeroCard({ className, children, ...props }: React.ComponentProps<"section">) {
  return (
    <section
      data-slot="hero-card"
      className={cn(
        "bg-brand shadow-glow squircle relative isolate overflow-hidden rounded-3xl text-white",
        className,
      )}
      {...props}
    >
      {/* Brilhos suaves (decorativos) para dar profundidade ao gradiente. */}
      <span
        aria-hidden
        className="pointer-events-none absolute -top-24 -right-16 -z-10 size-64 rounded-full bg-white/18 blur-3xl"
      />
      <span
        aria-hidden
        className="pointer-events-none absolute -bottom-28 -left-20 -z-10 size-64 rounded-full bg-[oklch(0.45_0.22_280)]/40 blur-3xl"
      />
      <span aria-hidden className="pointer-events-none absolute inset-0 -z-10 rounded-[inherit] shadow-[inset_0_1px_0_oklch(1_0_0/22%)]" />
      {children}
    </section>
  );
}

/** Bloco em vidro dentro do HeroCard (ex.: "Próximo compromisso"). */
export function HeroInset({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn("squircle rounded-2xl bg-white/14 ring-1 ring-white/20 backdrop-blur-sm ring-inset", className)}
      {...props}
    />
  );
}
