import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  [
    "squircle inline-flex shrink-0 items-center justify-center gap-2 rounded-xl text-sm font-semibold whitespace-nowrap select-none",
    // Transições (não keyframes): interrompíveis no meio do toque.
    "transition-[background-color,color,box-shadow,transform,opacity] duration-200 ease-(--ease-out-soft) active:scale-[0.97]",
    "disabled:pointer-events-none disabled:opacity-50",
    "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
    "focus-visible:ring-ring/40 outline-none focus-visible:ring-[3px]",
  ],
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground shadow-[inset_0_1px_0_oklch(1_0_0/20%),0_1px_2px_oklch(0.3_0.1_285/20%)] hover:bg-primary/90",
        /** Gradiente da marca: só para a ação principal de uma tela (no máximo uma). */
        brand: "bg-brand shadow-glow text-white shadow-[inset_0_1px_0_oklch(1_0_0/22%)] hover:brightness-110",
        destructive:
          "bg-destructive shadow-[inset_0_1px_0_oklch(1_0_0/18%)] text-white hover:bg-destructive/90",
        outline: "border-input bg-card shadow-card hover:bg-accent hover:text-accent-foreground border",
        secondary: "bg-secondary text-secondary-foreground hover:bg-secondary/80",
        ghost: "hover:bg-accent hover:text-accent-foreground",
        link: "text-primary underline decoration-primary/30 underline-offset-4 hover:decoration-primary active:scale-100",
      },
      size: {
        default: "h-11 px-4 has-[>svg]:px-3.5",
        /** 36px de visual, mas 44px de área de toque (hit-slop). */
        sm: "hit-slop relative h-9 gap-1.5 rounded-lg px-3 has-[>svg]:px-2.5",
        lg: "h-12 rounded-2xl px-6 text-base has-[>svg]:px-5",
        icon: "size-11 rounded-full",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<"button"> & VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot : "button";
  return <Comp data-slot="button" className={cn(buttonVariants({ variant, size, className }))} {...props} />;
}

export { Button, buttonVariants };
