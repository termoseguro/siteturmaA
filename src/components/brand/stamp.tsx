import type * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

/**
 * Etiqueta de status em pílula suave (fundo tingido + texto colorido).
 * Nome mantido por compatibilidade com o tema antigo; `tilt` é ignorado.
 * Em código novo, prefira <Badge> (src/components/ui/badge.tsx).
 * Ex.: <Stamp tone="destructive">Urgente</Stamp>
 */
const stampVariants = cva(
  "inline-flex w-fit shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[0.72rem] leading-5 font-semibold whitespace-nowrap [&>svg]:size-3",
  {
    variants: {
      tone: {
        primary: "bg-primary/12 text-primary",
        destructive: "bg-destructive/12 text-destructive",
        highlight: "bg-highlight/18 text-highlight-foreground dark:text-highlight",
        ink: "bg-foreground/8 text-foreground/85",
        muted: "bg-muted text-muted-foreground",
        success: "bg-success/12 text-success",
        warning: "bg-warning/14 text-warning",
      },
      tilt: { none: "", left: "", right: "" },
    },
    defaultVariants: { tone: "primary", tilt: "none" },
  },
);

export function Stamp({
  className,
  tone,
  tilt,
  ...props
}: React.ComponentProps<"span"> & VariantProps<typeof stampVariants>) {
  return <span data-slot="stamp" className={cn(stampVariants({ tone, tilt }), className)} {...props} />;
}

export { stampVariants };
