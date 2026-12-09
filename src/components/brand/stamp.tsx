import type * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const stampVariants = cva(
  "inline-flex w-fit shrink-0 items-center gap-1 rounded-md border-[1.5px] px-1.5 py-0.5 font-sans text-[0.68rem] leading-none font-bold tracking-[0.12em] whitespace-nowrap uppercase [&>svg]:size-3",
  {
    variants: {
      tone: {
        primary: "border-primary/70 text-primary",
        destructive: "border-destructive/75 text-destructive",
        highlight: "border-highlight-foreground/40 bg-highlight/70 text-highlight-foreground",
        ink: "border-foreground/45 text-foreground/80",
        muted: "border-muted-foreground/45 text-muted-foreground",
      },
      tilt: {
        none: "",
        left: "-rotate-3",
        right: "rotate-2",
      },
    },
    defaultVariants: { tone: "primary", tilt: "none" },
  },
);

/**
 * Carimbo: rótulo em caixa alta com borda de tinta, levemente torto se quiser.
 * Ex.: <Stamp tone="destructive" tilt="left">Urgente</Stamp>
 */
export function Stamp({
  className,
  tone,
  tilt,
  ...props
}: React.ComponentProps<"span"> & VariantProps<typeof stampVariants>) {
  return <span data-slot="stamp" className={cn(stampVariants({ tone, tilt }), className)} {...props} />;
}

export { stampVariants };
