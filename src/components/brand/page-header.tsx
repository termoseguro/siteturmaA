import type * as React from "react";

import { Handwritten } from "@/components/brand/handwritten";
import { cn } from "@/lib/utils";

/**
 * Cabeçalho de página interna: sobrelinha, título grande e um rabisco opcional.
 * <PageHeader eyebrow="2º semestre" title="Avisos" note="fica de olho!" />
 */
export function PageHeader({
  eyebrow,
  title,
  description,
  note,
  className,
  children,
}: {
  eyebrow?: string;
  title: string;
  description?: React.ReactNode;
  note?: string;
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <header className={cn("flex flex-col gap-1.5 pt-2", className)}>
      {eyebrow ? (
        <p className="text-muted-foreground text-[0.7rem] font-semibold tracking-[0.16em] uppercase">{eyebrow}</p>
      ) : null}
      <div className="flex flex-wrap items-end gap-x-3 gap-y-1">
        <h1 className="text-4xl leading-[1.05] font-semibold" style={{ fontVariationSettings: '"SOFT" 30' }}>
          {title}
        </h1>
        {note ? <Handwritten className="pb-1">{note}</Handwritten> : null}
      </div>
      {description ? <p className="text-muted-foreground max-w-prose">{description}</p> : null}
      {children}
    </header>
  );
}
