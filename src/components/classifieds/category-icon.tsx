import { BedDouble, Car, HandHelping, Package, Search, ShoppingBag, Tag } from "lucide-react";

import type { ClassifiedCategory } from "@/lib/classifieds";

const ICONS = {
  venda: ShoppingBag,
  procura: Search,
  servico: HandHelping,
  moradia: BedDouble,
  carona: Car,
  achados: Package,
  outro: Tag,
} as const;

/** Tom (fundo tingido + cor do ícone) por categoria. */
export const CLASSIFIED_TONE: Record<ClassifiedCategory, string> = {
  venda: "bg-primary/10 text-primary",
  procura: "bg-[oklch(0.62_0.14_220/0.14)] text-[oklch(0.5_0.14_235)] dark:text-[oklch(0.75_0.12_225)]",
  servico: "bg-success/12 text-success",
  moradia: "bg-warning/14 text-warning",
  carona: "bg-highlight/14 text-[oklch(0.55_0.19_25)] dark:text-highlight",
  achados: "bg-[oklch(0.6_0.2_345/0.13)] text-[oklch(0.52_0.2_345)] dark:text-[oklch(0.75_0.15_345)]",
  outro: "bg-muted text-muted-foreground",
};

export function ClassifiedIcon({ category, className }: { category: ClassifiedCategory; className?: string }) {
  const Icon = ICONS[category] ?? Tag;
  return <Icon className={className} aria-hidden />;
}
