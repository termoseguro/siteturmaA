import { BookOpen, CalendarDays, ClipboardCheck, NotebookPen, PartyPopper, type LucideProps } from "lucide-react";

import type { EventKind } from "@/lib/calendar/kinds";

const ICONS = {
  prova: NotebookPen,
  entrega: ClipboardCheck,
  feriado: PartyPopper,
  aula_extra: BookOpen,
  outro: CalendarDays,
} as const;

export function KindIcon({ kind, ...props }: { kind: EventKind } & LucideProps) {
  const Icon = ICONS[kind];
  return <Icon strokeWidth={1.9} aria-hidden {...props} />;
}
