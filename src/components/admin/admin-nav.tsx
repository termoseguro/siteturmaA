"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  CalendarDays,
  CalendarRange,
  ClipboardList,
  FolderOpen,
  Gift,
  GraduationCap,
  HandCoins,
  HeartCrack,
  Home,
  Inbox,
  Link2,
  Megaphone,
  MessageCircle,
  ScrollText,
  Ticket,
  Users,
  type LucideIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";

const tabs: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/admin", label: "Visão geral", icon: Home },
  { href: "/admin/alunos", label: "Alunos", icon: Users },
  { href: "/admin/professores", label: "Professores", icon: GraduationCap },
  { href: "/admin/contato", label: "Caixa de entrada", icon: Inbox },
  { href: "/admin/demandas", label: "Demandas", icon: ClipboardList },
  { href: "/admin/reunioes", label: "Reuniões e atas", icon: ScrollText },
  { href: "/admin/materiais", label: "Materiais", icon: FolderOpen },
  { href: "/admin/avisos", label: "Avisos", icon: Megaphone },
  { href: "/admin/calendario", label: "Calendário", icon: CalendarDays },
  { href: "/admin/materias", label: "Matérias e horários", icon: BookOpen },
  { href: "/admin/links", label: "Links", icon: Link2 },
  { href: "/admin/vaquinhas", label: "Vaquinhas", icon: HandCoins },
  { href: "/admin/crush", label: "Crush (denúncias)", icon: HeartCrack },
  { href: "/admin/beneficios", label: "Benefícios", icon: Gift },
  { href: "/admin/whatsapp", label: "WhatsApp", icon: MessageCircle },
  { href: "/admin/convites", label: "Convites", icon: Ticket },
  { href: "/admin/semestres", label: "Semestres e grupos", icon: CalendarRange },
];

export function AdminNav({
  pendingCount = 0,
  inboxCount = 0,
  review = { reunioes: 0, materiais: 0 },
  teacherCount = 0,
}: {
  /** Professores esperando liberação. */
  teacherCount?: number;
  pendingCount?: number;
  inboxCount?: number;
  /** Sugestões de pauta e materiais esperando a representação. */
  review?: { reunioes: number; materiais: number };
}) {
  const pathname = usePathname();
  return (
    <nav aria-label="Seções do painel" className="mx-auto max-w-4xl overflow-x-auto px-2">
      <ul className="flex gap-1">
        {tabs.map((t) => {
          const active = t.href === "/admin" ? pathname === "/admin" : pathname.startsWith(t.href);
          const Icon = t.icon;
          return (
            <li key={t.href}>
              <Link
                href={t.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex items-center gap-1.5 border-b-2 px-3 py-2 text-sm whitespace-nowrap transition-colors",
                  active
                    ? "border-primary text-foreground font-medium"
                    : "text-muted-foreground hover:text-foreground border-transparent",
                )}
              >
                <Icon className="size-4" aria-hidden />
                {t.label}
                {t.href === "/admin/contato" && inboxCount > 0 ? (
                  <span
                    className="bg-primary text-primary-foreground rounded-full px-1.5 text-[11px] leading-5 font-semibold tabular-nums"
                    aria-label={`${inboxCount} para ver`}
                  >
                    {inboxCount}
                  </span>
                ) : null}
                {(t.href === "/admin/reunioes" && review.reunioes > 0) || (t.href === "/admin/materiais" && review.materiais > 0) ? (
                  <span
                    className="bg-primary text-primary-foreground rounded-full px-1.5 text-[11px] leading-5 font-semibold tabular-nums"
                    aria-label={`${t.href === "/admin/reunioes" ? review.reunioes : review.materiais} para revisar`}
                  >
                    {t.href === "/admin/reunioes" ? review.reunioes : review.materiais}
                  </span>
                ) : null}
                {t.href === "/admin/professores" && teacherCount > 0 ? (
                  <span
                    className="bg-primary text-primary-foreground rounded-full px-1.5 text-[11px] leading-5 font-semibold tabular-nums"
                    aria-label={`${teacherCount} pendentes`}
                  >
                    {teacherCount}
                  </span>
                ) : null}
                {t.href === "/admin/alunos" && pendingCount > 0 ? (
                  <span
                    className="bg-primary text-primary-foreground rounded-full px-1.5 text-[11px] leading-5 font-semibold tabular-nums"
                    aria-label={`${pendingCount} pendentes`}
                  >
                    {pendingCount}
                  </span>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
