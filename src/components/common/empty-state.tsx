import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/** Estado vazio: ícone em círculo tingido, título curto e uma frase de apoio. */
export function EmptyState({
  title,
  description,
  icon,
  className,
}: {
  title: string;
  description?: string;
  icon?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "squircle bg-card/60 flex w-full flex-col items-center gap-1.5 rounded-2xl border px-6 py-9 text-center",
        className,
      )}
    >
      {icon ? (
        <div className="bg-brand-soft text-primary mb-2 grid size-14 place-items-center rounded-full [&_svg]:size-6">
          {icon}
        </div>
      ) : null}
      <p className="text-base leading-snug font-bold tracking-[-0.015em] text-balance">{title}</p>
      {description ? <p className="text-muted-foreground max-w-xs text-sm">{description}</p> : null}
    </div>
  );
}
