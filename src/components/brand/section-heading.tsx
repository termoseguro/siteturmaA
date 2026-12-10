import type * as React from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * Título de seção: título em negrito, sobrelinha opcional e um link
 * "Ver tudo" à direita (alvo de toque ≥ 44px).
 */
export function SectionHeading({
  eyebrow,
  title,
  href,
  linkLabel = "Ver tudo",
  icon,
  className,
}: {
  eyebrow?: string;
  title: string;
  href?: string;
  linkLabel?: string;
  icon?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex items-end justify-between gap-3", className)}>
      <div className="min-w-0">
        {eyebrow ? (
          <p className="text-muted-foreground flex items-center gap-1.5 text-xs font-semibold [&_svg]:size-3.5">
            {icon}
            {eyebrow}
          </p>
        ) : null}
        <h2 className="text-xl leading-tight font-bold tracking-[-0.02em]">{title}</h2>
      </div>
      {href ? (
        <Link
          href={href}
          className="text-primary hover:bg-primary/8 focus-visible:ring-ring/40 -mr-2 inline-flex min-h-11 shrink-0 items-center gap-0.5 rounded-full pr-2 pl-3 text-sm font-semibold transition-colors outline-none focus-visible:ring-[3px]"
        >
          {linkLabel}
          <ChevronRight className="size-4" aria-hidden />
        </Link>
      ) : null}
    </div>
  );
}
