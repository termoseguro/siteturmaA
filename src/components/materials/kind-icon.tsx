import { BookOpen, File, ListChecks, NotebookPen, Presentation, ScrollText, Video } from "lucide-react";

import { cn } from "@/lib/utils";

const ICONS = {
  resumo: NotebookPen,
  slides: Presentation,
  lista: ListChecks,
  prova_antiga: ScrollText,
  livro: BookOpen,
  video: Video,
  outro: File,
} as const;

/** Tons por tipo (fundo tingido + ícone), no mesmo espírito das categorias de links. */
export const MATERIAL_KIND_TONE: Record<string, string> = {
  resumo: "bg-primary/12 text-primary",
  slides: "bg-highlight/14 text-highlight",
  lista: "bg-success/12 text-success",
  prova_antiga: "bg-warning/14 text-warning",
  livro: "bg-secondary text-secondary-foreground",
  video: "bg-destructive/10 text-destructive",
  outro: "bg-muted text-muted-foreground",
};

export function MaterialKindIcon({ kind, className }: { kind: string; className?: string }) {
  const Icon = ICONS[kind as keyof typeof ICONS] ?? File;
  return <Icon className={cn("size-[1.1rem]", className)} aria-hidden />;
}
