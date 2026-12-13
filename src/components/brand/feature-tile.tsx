import type * as React from "react";
import Link from "next/link";

import { cn } from "@/lib/utils";

import { QUICK_ACTION_TONES, type QuickActionTone } from "./quick-action";

/** Brilho suave da cor do ícone no canto do bloco (dá vida sem pintar o cartão todo). */
const TONE_GLOW: Record<QuickActionTone, string> = {
  violet: "oklch(0.6 0.22 295 / 26%)",
  coral: "oklch(0.68 0.19 30 / 26%)",
  blue: "oklch(0.6 0.16 245 / 26%)",
  green: "oklch(0.62 0.15 150 / 26%)",
  pink: "oklch(0.62 0.21 355 / 26%)",
  amber: "oklch(0.72 0.16 65 / 28%)",
  teal: "oklch(0.64 0.12 190 / 26%)",
  indigo: "oklch(0.56 0.19 262 / 26%)",
};

/**
 * Bloco de funcionalidade: ícone colorido (mesma família dos atalhos da home),
 * nome em negrito e uma linha dizendo para que serve. Use dentro de <FeatureTileGrid>.
 */
export function FeatureTile({
  href,
  title,
  subtitle,
  icon,
  tone,
  wide = false,
  className,
}: {
  href: string;
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  tone: QuickActionTone;
  /** Ocupa a linha inteira, com ícone ao lado do texto (use no último de uma seção ímpar). */
  wide?: boolean;
  className?: string;
}) {
  return (
    <Link
      href={href}
      style={{
        backgroundImage: `radial-gradient(120% 90% at 0% 0%, ${TONE_GLOW[tone]}, transparent 60%)`,
      }}
      className={cn(
        "surface squircle pressable group/ft relative flex gap-3 overflow-hidden rounded-2xl p-3.5 outline-none",
        wide
          ? "col-span-2 flex-row items-center sm:col-span-1 sm:flex-col sm:items-start"
          : "flex-col",
        "focus-visible:ring-ring/40 focus-visible:ring-[3px]",
        className,
      )}
    >
      <span
        className={cn(
          "squircle grid size-11 shrink-0 place-items-center rounded-[0.9rem] bg-linear-to-br text-white",
          "shadow-[inset_0_1px_0_oklch(1_0_0/25%),0_8px_16px_-10px_oklch(0.3_0.1_285/60%)]",
          "transition-transform duration-200 ease-(--ease-out-soft) group-hover/ft:-translate-y-0.5",
          "[&_svg]:size-5.5",
          QUICK_ACTION_TONES[tone],
        )}
      >
        {icon}
      </span>
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="text-[0.95rem] leading-tight font-bold tracking-[-0.015em] text-balance">
          {title}
        </span>
        <span className="text-muted-foreground line-clamp-2 text-xs leading-snug text-pretty">
          {subtitle}
        </span>
      </span>
    </Link>
  );
}

export function FeatureTileGrid({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      className={cn("grid grid-cols-2 gap-3 sm:grid-cols-3", className)}
      {...props}
    />
  );
}
