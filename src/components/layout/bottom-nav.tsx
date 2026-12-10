"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, House, LayoutGrid, Megaphone, Users } from "lucide-react";

import { cn } from "@/lib/utils";

const items = [
  { href: "", label: "Início", icon: House, also: null },
  { href: "/avisos", label: "Avisos", icon: Megaphone, also: null },
  { href: "/mural", label: "Turma", icon: Users, also: "/carometro" },
  { href: "/calendario", label: "Agenda", icon: CalendarDays, also: null },
  { href: "/utilidades", label: "Mais", icon: LayoutGrid, also: null },
] as const;

/**
 * Tab bar estilo iOS: vidro fosco, ícone + rótulo, item ativo na cor da marca.
 * Alvos de 52px (≥ 44px), respeita a barra de gestos (safe area)
 * e fica parada durante as transições de página (view-transition-name).
 */
export function BottomNav({ semesterCode }: { semesterCode: string }) {
  const pathname = usePathname();
  const base = `/${semesterCode}`;

  return (
    <nav
      aria-label="Navegação principal"
      style={{ viewTransitionName: "bottom-nav" }}
      className="glass fixed inset-x-0 bottom-0 z-40 border-t pb-safe px-safe"
    >
      <ul className="mx-auto grid max-w-2xl grid-cols-5">
        {items.map(({ href, label, icon: Icon, also }) => {
          const target = `${base}${href}`;
          const active =
            href === "" ? pathname === base : pathname.startsWith(target) || (also !== null && pathname.startsWith(`${base}${also}`));
          return (
            <li key={label}>
              <Link
                href={target}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "group flex min-h-13 flex-col items-center justify-center gap-0.5 pt-1.5 pb-1 text-[0.68rem] font-semibold tracking-[-0.005em] transition-colors duration-200",
                  "focus-visible:ring-ring/40 rounded-xl outline-none focus-visible:ring-[3px]",
                  active ? "text-primary" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <span className="relative grid h-7 w-12 place-items-center transition-transform duration-200 ease-(--ease-out-soft) group-active:scale-88">
                  {/* Brilho atrás do ícone ativo (sutil, na cor da marca). */}
                  <span
                    aria-hidden
                    className={cn(
                      "bg-primary/14 absolute inset-0 rounded-full transition-[opacity,transform] duration-300 ease-(--ease-out-soft)",
                      active ? "scale-100 opacity-100" : "scale-75 opacity-0",
                    )}
                  />
                  <Icon className="relative size-[1.35rem]" strokeWidth={active ? 2.4 : 1.9} aria-hidden />
                </span>
                <span>{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
