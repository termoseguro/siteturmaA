import { Building2, FolderOpen, Link2, Map, Stethoscope, Wallet, type LucideProps } from "lucide-react";

import type { LinkCategory } from "@/lib/links/categories";

const ICONS = {
  secretaria: Building2,
  atestado: Stethoscope,
  financeiro: Wallet,
  materiais: FolderOpen,
  mapa_salas: Map,
  outro: Link2,
} as const;

/** Tons por categoria (fundo tingido + ícone), dentro da paleta do app. */
export const CATEGORY_TONE: Record<LinkCategory, string> = {
  secretaria: "bg-primary/10 text-primary",
  atestado: "bg-destructive/10 text-destructive",
  financeiro: "bg-success/10 text-success",
  materiais: "bg-warning/12 text-warning",
  mapa_salas: "bg-secondary text-secondary-foreground",
  outro: "bg-muted text-muted-foreground",
};

export function CategoryIcon({ category, ...props }: { category: LinkCategory } & LucideProps) {
  const Icon = ICONS[category];
  return <Icon strokeWidth={1.9} aria-hidden {...props} />;
}
