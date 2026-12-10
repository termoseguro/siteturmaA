import type * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Foto em destaque: imagem quadrada com cantos arredondados e legenda limpa embaixo.
 * Passe a imagem como `children` (ex.: <Image fill ... />); o slot é
 * `relative aspect-square overflow-hidden`, então `fill` funciona.
 * (Nome mantido por compatibilidade; `tilt` é ignorado. Para foto de pessoa
 * pequena, prefira <Avatar>.)
 *
 * <Polaroid caption="Ana" note="G2"><Image src=... alt=... fill /></Polaroid>
 */
export function Polaroid({
  caption,
  note,
  tilt: _tilt,
  className,
  children,
  ...props
}: Omit<React.ComponentProps<"figure">, "children"> & {
  caption?: React.ReactNode;
  note?: React.ReactNode;
  tilt?: "none" | "left" | "right";
  children?: React.ReactNode;
}) {
  void _tilt;
  return (
    <figure data-slot="polaroid" className={cn("relative flex flex-col gap-2.5", className)} {...props}>
      <div className="bg-muted squircle shadow-elevated relative aspect-square overflow-hidden rounded-3xl">
        {children}
      </div>
      {caption || note ? (
        <figcaption className="flex min-w-0 items-baseline justify-between gap-2 px-1">
          {caption ? <span className="truncate text-base leading-tight font-bold tracking-tight">{caption}</span> : null}
          {note ? <span className="text-muted-foreground shrink-0 text-xs font-medium">{note}</span> : null}
        </figcaption>
      ) : null}
    </figure>
  );
}
