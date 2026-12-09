import Link from "next/link";
import { ChevronDown } from "lucide-react";

import type { Semester } from "@/lib/semesters";
import { cn } from "@/lib/utils";

/**
 * Seletor de semestre sem JavaScript (<details>): o histórico fica
 * navegável em /1a, /2a... mesmo depois que o semestre acaba.
 */
export function SemesterSwitcher({ current, semesters }: { current: Semester; semesters: Semester[] }) {
  return (
    <details className="group relative">
      <summary className="hover:bg-accent flex cursor-pointer list-none items-center gap-1 rounded-md px-2 py-1 text-sm font-medium [&::-webkit-details-marker]:hidden">
        {current.code.toUpperCase()}
        {current.is_active ? null : <span className="text-muted-foreground font-normal">(histórico)</span>}
        <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <ul className="bg-popover text-popover-foreground absolute right-0 z-50 mt-1 min-w-48 rounded-md border p-1 shadow-md">
        {semesters.map((s) => (
          <li key={s.id}>
            <Link
              href={`/${s.code}`}
              className={cn(
                "hover:bg-accent flex items-center justify-between rounded-sm px-2 py-1.5 text-sm",
                s.id === current.id && "bg-accent font-medium",
              )}
            >
              <span>{s.label}</span>
              {s.is_active ? <span className="text-primary text-xs">atual</span> : null}
            </Link>
          </li>
        ))}
      </ul>
    </details>
  );
}
