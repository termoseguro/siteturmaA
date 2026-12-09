import Link from "next/link";
import { Check, ChevronDown } from "lucide-react";

import type { Semester } from "@/lib/semesters";
import { cn } from "@/lib/utils";

/**
 * Seletor de semestre sem JavaScript (<details>): o histórico fica
 * navegável em /1a, /2a... mesmo depois que o semestre acaba.
 * Visual de "aba de fichário" com o código do semestre.
 */
export function SemesterSwitcher({ current, semesters }: { current: Semester; semesters: Semester[] }) {
  return (
    <details className="group relative">
      <summary
        aria-label={`Semestre: ${current.label}. Trocar semestre`}
        className={cn(
          "hover:bg-accent flex min-h-11 cursor-pointer list-none items-center gap-1 rounded-full px-2.5 text-sm font-semibold transition-colors [&::-webkit-details-marker]:hidden",
          "focus-visible:ring-ring/40 outline-none focus-visible:ring-[3px]",
        )}
      >
        <span
          data-numeric
          className={cn(
            "rounded-md border-[1.5px] px-1.5 py-0.5 text-xs leading-none tracking-wider",
            current.is_active ? "border-primary/60 text-primary" : "border-muted-foreground/50 text-muted-foreground",
          )}
        >
          {current.code.toUpperCase()}
        </span>
        {current.is_active ? null : <span className="text-muted-foreground text-xs font-normal">histórico</span>}
        <ChevronDown
          className="text-muted-foreground size-4 transition-transform duration-200 group-open:rotate-180"
          aria-hidden
        />
      </summary>
      <div className="bg-popover text-popover-foreground shadow-paper-lg squircle absolute right-0 z-50 mt-1.5 min-w-60 rounded-2xl border p-1.5">
        <p className="text-muted-foreground px-2.5 pt-1.5 pb-1 text-[0.68rem] font-semibold tracking-[0.16em] uppercase">
          Páginas do anuário
        </p>
        <ul>
          {semesters.map((s) => {
            const isCurrent = s.id === current.id;
            return (
              <li key={s.id}>
                <Link
                  href={`/${s.code}`}
                  aria-current={isCurrent ? "page" : undefined}
                  className={cn(
                    "hover:bg-accent flex min-h-11 items-center justify-between gap-3 rounded-xl px-2.5 text-sm transition-colors",
                    isCurrent && "bg-accent font-semibold",
                  )}
                >
                  <span className="flex items-center gap-2">
                    <Check className={cn("text-primary size-4", !isCurrent && "invisible")} aria-hidden />
                    {s.label}
                  </span>
                  {s.is_active ? (
                    <span className="text-primary text-[0.68rem] font-bold tracking-wider uppercase">atual</span>
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </details>
  );
}
