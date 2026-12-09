import Link from "next/link";

import { cn } from "@/lib/utils";

export type Bar = {
  label: string;
  value: number;
  href?: string;
  /** Destaca uma barra que pede atenção (ex.: "Sem grupo"). */
  muted?: boolean;
};

/**
 * Barras horizontais em CSS puro: rótulo, número e proporção do total.
 * O texto já traz o valor; a barra é só reforço visual (aria-hidden).
 */
export function BarList({ bars, total, className }: { bars: Bar[]; total: number; className?: string }) {
  const max = Math.max(1, ...bars.map((b) => b.value));
  return (
    <ul className={cn("flex flex-col gap-3", className)}>
      {bars.map((b) => {
        const pct = total > 0 ? Math.round((b.value / total) * 100) : 0;
        const label = (
          <span className="flex items-baseline justify-between gap-3 text-sm">
            <span className={cn("min-w-0 truncate", b.muted && "text-muted-foreground")}>{b.label}</span>
            <span className="shrink-0 tabular-nums">
              <span className="font-semibold">{b.value}</span>
              <span className="text-muted-foreground ml-1.5 inline-block w-9 text-right text-xs">{pct}%</span>
            </span>
          </span>
        );
        return (
          <li key={b.label} className="flex flex-col gap-1.5">
            {b.href ? (
              <Link href={b.href} className="hover:underline">
                {label}
              </Link>
            ) : (
              label
            )}
            <span aria-hidden className="bg-muted block h-2 overflow-hidden rounded-full">
              <span
                className={cn(
                  "block h-full rounded-full transition-[width] duration-500",
                  b.muted ? "bg-muted-foreground/40" : "bg-primary",
                )}
                style={{ width: `${b.value === 0 ? 0 : Math.max(3, (b.value / max) * 100)}%` }}
              />
            </span>
          </li>
        );
      })}
    </ul>
  );
}
