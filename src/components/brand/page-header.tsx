import type * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Título grande de tela (estilo "large title" do iOS): sobrelinha opcional,
 * título em 800 com tracking negativo e uma etiqueta curta opcional (`note`).
 * <PageHeader eyebrow="2º semestre" title="Avisos" note="3 novos" />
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
    <header className={cn("flex flex-col gap-1 pt-1", className)}>
      {eyebrow ? <p className="text-primary text-sm font-semibold">{eyebrow}</p> : null}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h1 className="text-[2rem] leading-[1.1] font-extrabold tracking-[-0.03em]">{title}</h1>
        {note ? (
          <span className="bg-secondary text-secondary-foreground rounded-full px-2.5 py-0.5 text-xs font-semibold">
            {note}
          </span>
        ) : null}
      </div>
      {description ? <p className="text-muted-foreground max-w-prose text-[0.95rem]">{description}</p> : null}
      {children}
    </header>
  );
}
