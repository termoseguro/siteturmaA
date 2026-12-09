import type * as React from "react";

import { cn } from "@/lib/utils";

const TILT = {
  none: "",
  left: "-rotate-2",
  right: "rotate-[1.5deg]",
} as const;

/**
 * Foto estilo polaroid: moldura branca, foto quadrada e legenda manuscrita.
 * Passe a imagem como `children` (ex.: <Image fill ... />); o slot é
 * `relative aspect-square overflow-hidden`, então `fill` funciona.
 *
 * <Polaroid caption="Ana" note="G2" tilt="left"><Image src=... alt=... fill /></Polaroid>
 */
export function Polaroid({
  caption,
  note,
  tilt = "none",
  className,
  children,
  ...props
}: Omit<React.ComponentProps<"figure">, "children"> & {
  caption?: React.ReactNode;
  note?: React.ReactNode;
  tilt?: keyof typeof TILT;
  children?: React.ReactNode;
}) {
  return (
    <figure
      data-slot="polaroid"
      className={cn(
        "bg-card shadow-paper relative flex flex-col gap-2 rounded-[6px] border p-2 pb-3 transition-transform duration-300 ease-(--ease-out-soft) hover:rotate-0",
        TILT[tilt],
        className,
      )}
      {...props}
    >
      <div className="bg-muted relative aspect-square overflow-hidden rounded-[3px]">{children}</div>
      {caption || note ? (
        <figcaption className="flex min-w-0 items-baseline justify-between gap-2 px-0.5">
          {caption ? <span className="font-hand truncate text-xl leading-none">{caption}</span> : null}
          {note ? <span className="text-muted-foreground shrink-0 text-xs">{note}</span> : null}
        </figcaption>
      ) : null}
    </figure>
  );
}
