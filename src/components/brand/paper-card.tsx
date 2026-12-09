import type * as React from "react";

import { cn } from "@/lib/utils";

const TILT = {
  none: "",
  left: "-rotate-[0.6deg]",
  right: "rotate-[0.5deg]",
} as const;

/**
 * Recorte de papel: superfície com sombra quente, opcionalmente com um
 * pedaço de fita adesiva no topo (`tape`) e levemente torta (`tilt`).
 * A inclinação some ao passar o dedo/mouse (transição, interrompível).
 */
export function PaperCard({
  className,
  tape = false,
  tilt = "none",
  children,
  ...props
}: React.ComponentProps<"div"> & { tape?: boolean; tilt?: keyof typeof TILT }) {
  return (
    <div
      data-slot="paper-card"
      className={cn(
        "paper squircle relative rounded-2xl transition-transform duration-300 ease-(--ease-out-soft) hover:rotate-0",
        TILT[tilt],
        className,
      )}
      {...props}
    >
      {tape ? <Tape /> : null}
      {children}
    </div>
  );
}

/** Pedaço de fita adesiva translúcida (decorativo). */
export function Tape({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "pointer-events-none absolute -top-2.5 left-1/2 h-5 w-16 -translate-x-1/2 -rotate-2 rounded-[2px] bg-(--tape) shadow-[0_1px_1px_oklch(0.3_0.03_70/10%)]",
        className,
      )}
    />
  );
}
