"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";

const tabs = [
  { href: "/admin", label: "Início" },
  { href: "/admin/alunos", label: "Alunos" },
  { href: "/admin/convites", label: "Convites" },
  { href: "/admin/semestres", label: "Semestres" },
];

export function AdminNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Seções do painel" className="mx-auto max-w-3xl overflow-x-auto px-2">
      <ul className="flex gap-1">
        {tabs.map((t) => {
          const active = t.href === "/admin" ? pathname === "/admin" : pathname.startsWith(t.href);
          return (
            <li key={t.href}>
              <Link
                href={t.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-block border-b-2 px-3 py-2 text-sm whitespace-nowrap",
                  active ? "border-primary text-foreground font-medium" : "text-muted-foreground border-transparent",
                )}
              >
                {t.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
