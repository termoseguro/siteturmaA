"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, House, Megaphone, Menu, Users } from "lucide-react";

import { cn } from "@/lib/utils";

const items = [
  { href: "", label: "Início", icon: House },
  { href: "/avisos", label: "Avisos", icon: Megaphone },
  { href: "/carometro", label: "Turma", icon: Users },
  { href: "/calendario", label: "Agenda", icon: CalendarDays },
  { href: "/utilidades", label: "Mais", icon: Menu },
] as const;

/**
 * Navegação inferior, pensada para o polegar no celular.
 * Alvos de 56px de altura (≥ 44px), respeita a barra de gestos (safe area)
 * e fica parada durante as transições de página (view-transition-name).
 */
export function BottomNav({ semesterCode }: { semesterCode: string }) {
  const pathname = usePathname();
  const base = `/${semesterCode}`;

  return (
    <nav
      aria-label="Navegação principal"
      style={{ viewTransitionName: "bottom-nav" }}
      className="bg-background/90 supports-backdrop-filter:bg-background/75 fixed inset-x-0 bottom-0 z-40 border-t backdrop-blur-md backdrop-saturate-150 pb-safe px-safe"
    >
      <ul className="mx-auto grid max-w-2xl grid-cols-5 gap-1 py-1.5">
        {items.map(({ href, label, icon: Icon }) => {
          const target = `${base}${href}`;
          const active = href === "" ? pathname === base : pathname.startsWith(target);
          return (
            <li key={label}>
              <Link
                href={target}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "group flex min-h-14 flex-col items-center justify-center gap-1 rounded-2xl text-[0.7rem] font-medium transition-colors duration-200",
                  "focus-visible:ring-ring/40 outline-none focus-visible:ring-[3px]",
                  active ? "text-primary" : "text-muted-foreground hover:text-foreground active:text-foreground",
                )}
              >
                <span
                  className={cn(
                    "squircle grid h-8 w-14 place-items-center rounded-full transition-[background-color,transform] duration-300 ease-(--ease-out-soft) group-active:scale-90",
                    active ? "bg-secondary" : "group-hover:bg-accent",
                  )}
                >
                  <Icon className="size-5" strokeWidth={active ? 2.25 : 1.75} aria-hidden />
                </span>
                <span className={cn(active && "font-semibold")}>{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
