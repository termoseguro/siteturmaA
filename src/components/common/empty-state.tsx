import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/** Estado vazio com cara de página em branco do anuário (borda picotada). */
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
        "squircle bg-card/50 flex w-full flex-col items-center gap-1.5 rounded-2xl border-2 border-dashed px-6 py-8 text-center",
        className,
      )}
    >
      {icon ? (
        <div className="bg-secondary text-secondary-foreground mb-1 grid size-12 place-items-center rounded-full [&_svg]:size-6">
          {icon}
        </div>
      ) : null}
      <p className="font-display text-lg leading-snug font-semibold text-balance">{title}</p>
      {description ? <p className="text-muted-foreground max-w-xs text-sm">{description}</p> : null}
    </div>
  );
}
