import type * as React from "react";

import { cn } from "@/lib/utils";

/**
 * @deprecated A fonte manuscrita saiu da identidade. Hoje renderiza um texto
 * de apoio pequeno na cor da marca. Em código novo, use texto comum.
 */
export function Handwritten({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="handwritten"
      className={cn("text-primary inline-block text-sm font-semibold", className)}
      {...props}
    />
  );
}
