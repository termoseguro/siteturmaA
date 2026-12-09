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

/** Navegação inferior, pensada para o polegar no celular. */
export function BottomNav({ semesterCode }: { semesterCode: string }) {
  const pathname = usePathname();
  const base = `/${semesterCode}`;

  return (
    <nav
      aria-label="Navegação principal"
      className="bg-background/95 supports-[backdrop-filter]:bg-background/80 fixed inset-x-0 bottom-0 z-40 border-t backdrop-blur pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="mx-auto grid max-w-2xl grid-cols-5">
        {items.map(({ href, label, icon: Icon }) => {
          const target = `${base}${href}`;
          const active = href === "" ? pathname === base : pathname.startsWith(target);
          return (
            <li key={label}>
              <Link
                href={target}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-16 flex-col items-center justify-center gap-1 text-xs transition-colors",
                  active ? "text-primary font-medium" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Icon className="size-5" aria-hidden />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
