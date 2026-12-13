import type * as React from "react";
import Link from "next/link";

import { cn } from "@/lib/utils";

/** Cores dos ícones de atalho (gradientes vivos, iniciais brancas com contraste AA). */
export const QUICK_ACTION_TONES = {
  violet: "from-[oklch(0.55_0.22_285)] to-[oklch(0.6_0.22_315)]",
  coral: "from-[oklch(0.62_0.2_20)] to-[oklch(0.68_0.18_50)]",
  blue: "from-[oklch(0.55_0.17_255)] to-[oklch(0.62_0.14_220)]",
  green: "from-[oklch(0.55_0.14_160)] to-[oklch(0.64_0.15_135)]",
  pink: "from-[oklch(0.58_0.21_345)] to-[oklch(0.64_0.2_10)]",
  amber: "from-[oklch(0.66_0.16_65)] to-[oklch(0.62_0.19_35)]",
  teal: "from-[oklch(0.56_0.11_200)] to-[oklch(0.64_0.12_175)]",
  indigo: "from-[oklch(0.5_0.19_268)] to-[oklch(0.58_0.17_245)]",
} as const;

export type QuickActionTone = keyof typeof QUICK_ACTION_TONES;

/**
 * Atalho estilo ícone de app: squircle colorido com o ícone e o rótulo embaixo.
 * Use dentro de <QuickActionGrid> (4 colunas no celular).
 */
export function QuickAction({
  href,
  label,
  icon,
  tone = "violet",
  className,
}: {
  href: string;
  label: string;
  icon: React.ReactNode;
  tone?: QuickActionTone;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "group/qa focus-visible:ring-ring/40 flex min-h-11 flex-col items-center gap-2 rounded-2xl py-1 text-center outline-none focus-visible:ring-[3px]",
        className,
      )}
    >
      <span
        className={cn(
          "squircle grid size-15 place-items-center rounded-[1.15rem] bg-linear-to-br text-white",
          "shadow-[inset_0_1px_0_oklch(1_0_0/25%),0_8px_18px_-10px_oklch(0.3_0.1_285/55%)]",
          "transition-transform duration-200 ease-(--ease-out-soft) group-hover/qa:-translate-y-0.5 group-active/qa:scale-92",
          "[&_svg]:size-6.5",
          QUICK_ACTION_TONES[tone],
        )}
      >
        {icon}
      </span>
      <span className="text-foreground/90 line-clamp-2 w-full text-xs leading-tight font-semibold text-balance">{label}</span>
    </Link>
  );
}

export function QuickActionGrid({ className, ...props }: React.ComponentProps<"nav">) {
  return <nav className={cn("grid grid-cols-4 gap-2", className)} {...props} />;
}
