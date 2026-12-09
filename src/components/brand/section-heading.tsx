import type * as React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * Título de seção do anuário: sobrelinha pequena, título em Fraunces,
 * fio fino e um link "ver tudo" opcional (alvo de toque ≥ 44px).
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
          <p className="text-muted-foreground flex items-center gap-1.5 text-[0.7rem] font-semibold tracking-[0.16em] uppercase [&_svg]:size-3.5">
            {icon}
            {eyebrow}
          </p>
        ) : null}
        <h2 className="text-2xl leading-tight font-semibold">{title}</h2>
      </div>
      {href ? (
        <Link
          href={href}
          className="text-primary hover:bg-accent -mr-2 inline-flex min-h-11 shrink-0 items-center gap-1 rounded-full px-3 text-sm font-semibold transition-colors"
        >
          {linkLabel}
          <ArrowRight className="size-4" aria-hidden />
        </Link>
      ) : null}
    </div>
  );
}
