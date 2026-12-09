import type * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Anotação manuscrita (Caveat), só decorativa: "turma de 2027", "não esquece!".
 * Nunca use para conteúdo importante (legibilidade).
 */
export function Handwritten({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="handwritten"
      className={cn("font-hand text-primary inline-block -rotate-2 text-xl leading-none", className)}
      {...props}
    />
  );
}
