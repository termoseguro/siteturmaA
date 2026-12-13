import Link from "next/link";
import { LayoutGrid, Newspaper } from "lucide-react";

import { cn } from "@/lib/utils";

/** Alternância "Carômetro | Mural" no topo da aba Turma (a aba abre no Carômetro). */
export function TurmaTabs({ base, active }: { base: string; active: "mural" | "carometro" }) {
  const tabs = [
    { key: "carometro", label: "Carômetro", href: `${base}/carometro`, icon: LayoutGrid },
    { key: "mural", label: "Mural", href: `${base}/mural`, icon: Newspaper },
  ] as const;
  return (
    <nav aria-label="Turma" className="bg-muted grid grid-cols-2 gap-1 rounded-2xl p-1">
      {tabs.map(({ key, label, href, icon: Icon }) => (
        <Link
          key={key}
          href={href}
          aria-current={active === key ? "page" : undefined}
          className={cn(
            "focus-visible:ring-ring/40 flex min-h-11 items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-colors outline-none focus-visible:ring-[3px]",
            active === key ? "bg-card text-foreground shadow-card" : "text-muted-foreground hover:text-foreground",
          )}
        >
          <Icon className="size-4" aria-hidden />
          {label}
        </Link>
      ))}
    </nav>
  );
}
