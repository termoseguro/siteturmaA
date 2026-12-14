import {
  Landmark,
  CalendarClock,
  CalendarDays,
  ClipboardCheck,
  ClipboardList,
  Coins,
  Contact,
  BookOpenCheck,
  Gift,
  HandCoins,
  Heart,
  Images,
  Link2,
  Megaphone,
  MessageSquareText,
  Package,
  Receipt,
  ScrollText,
  ShoppingBag,
  Users,
  type LucideIcon,
  Video,
} from "lucide-react";

import type { HomeShortcutId } from "@/lib/home-layout";

const ICONS: Record<HomeShortcutId, LucideIcon> = {
  mural: Users,
  carometro: Contact,
  avisos: Megaphone,
  calendario: CalendarDays,
  horarios: CalendarClock,
  faltas: ClipboardCheck,
  demandas: ClipboardList,
  contato: MessageSquareText,
  classificados: ShoppingBag,
  vaquinhas: HandCoins,
  contas: Landmark,
  compras: Package,
  beneficios: Gift,
  crush: Heart,
  provas: BookOpenCheck,
  fotos: Images,
  reunioes: ScrollText,
  fronteira: Coins,
  ponte: Video,
  mensalidades: Receipt,
  utilidades: Link2,
};

/** Ícone de cada atalho da home (o mesmo na home e na tela de personalizar). */
export function ShortcutIcon({ id, className }: { id: HomeShortcutId; className?: string }) {
  const Icon = ICONS[id];
  return <Icon className={className} aria-hidden />;
}
