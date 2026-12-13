import Link from "next/link";
import { Check, ChevronDown } from "lucide-react";

import type { Semester } from "@/lib/semesters";
import { cn } from "@/lib/utils";

/** "2º semestre — 2027.1" → "2º sem." (cabe na pílula do header). Sem padrão reconhecível, usa o código. */
function shortLabel(s: Semester) {
  const first = s.label.split(/\s+—\s+/)[0]?.trim() ?? "";
  const m = first.match(/^(\d+\s*[ºª°]?)\s*semestre$/i);
  if (m) return `${m[1].replace(/\s+/g, "")} sem.`;
  return first && first.length <= 12 ? first : s.code.toUpperCase();
}

/**
 * Seletor de semestre sem JavaScript (<details>): o histórico fica
 * navegável em /1a, /2a... mesmo depois que o semestre acaba.
 * Visual: pílula com o nome curto do semestre ("2º sem.") + menu em vidro.
 * Com um semestre só (e ele é o atual), não há o que trocar: some.
 */
export function SemesterSwitcher({ current, semesters }: { current: Semester; semesters: Semester[] }) {
  if (semesters.length <= 1 && current.is_active) return null;
  return (
    <details className="group relative">
      <summary
        aria-label={`Semestre: ${current.label}. Trocar semestre`}
        className={cn(
          "flex min-h-11 cursor-pointer list-none items-center rounded-full px-1 [&::-webkit-details-marker]:hidden",
          "focus-visible:ring-ring/40 outline-none focus-visible:ring-[3px]",
        )}
      >
        <span
          className={cn(
            "flex h-8 items-center gap-1 rounded-full pr-2 pl-3 text-xs font-bold transition-colors",
            current.is_active
              ? "bg-secondary text-secondary-foreground group-hover:bg-secondary/80"
              : "bg-muted text-muted-foreground group-hover:bg-accent",
          )}
        >
          <span data-numeric>{shortLabel(current)}</span>
          {current.is_active ? null : <span className="font-medium">· histórico</span>}
          <ChevronDown className="size-3.5 transition-transform duration-200 group-open:rotate-180" aria-hidden />
        </span>
      </summary>
      <div className="glass text-popover-foreground shadow-elevated squircle animate-in fade-in zoom-in-95 absolute right-0 z-50 mt-1.5 min-w-64 origin-top-right rounded-2xl border p-1.5 duration-200 motion-reduce:animate-none">
        <p className="text-muted-foreground px-3 pt-2 pb-1 text-xs font-semibold">Semestres</p>
        <ul>
          {semesters.map((s) => {
            const isCurrent = s.id === current.id;
            return (
              <li key={s.id}>
                <Link
                  href={`/${s.code}`}
                  aria-current={isCurrent ? "page" : undefined}
                  className={cn(
                    "hover:bg-accent flex min-h-11 items-center justify-between gap-3 rounded-xl px-3 text-sm transition-colors",
                    isCurrent && "font-semibold",
                  )}
                >
                  <span className="flex items-center gap-2">
                    <Check className={cn("text-primary size-4", !isCurrent && "invisible")} aria-hidden />
                    {s.label}
                  </span>
                  {s.is_active ? (
                    <span className="bg-success/12 text-success rounded-full px-2 py-0.5 text-xs font-bold">
                      atual
                    </span>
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
