import type { Enums } from "@/types/database";

export type EventKind = Enums<"event_kind">;

export const EVENT_KINDS = ["prova", "entrega", "feriado", "aula_extra", "outro"] as const satisfies readonly EventKind[];

export const EVENT_KIND_LABEL: Record<EventKind, string> = {
  prova: "Prova",
  entrega: "Entrega",
  feriado: "Feriado",
  aula_extra: "Aula extra",
  outro: "Outro",
};

/** Cor por tipo (mesma convenção da home): etiqueta suave, bloquinho da data e pontinho do mês. */
export const EVENT_KIND_TONE: Record<
  EventKind,
  { badge: "danger" | "warning" | "success" | "secondary" | "muted"; tile: string; dot: string; chip: string }
> = {
  prova: {
    badge: "danger",
    tile: "bg-destructive/10 text-destructive",
    dot: "bg-destructive",
    chip: "aria-pressed:bg-destructive/12 aria-pressed:text-destructive aria-pressed:border-destructive/30",
  },
  entrega: {
    badge: "warning",
    tile: "bg-warning/12 text-warning",
    dot: "bg-warning",
    chip: "aria-pressed:bg-warning/14 aria-pressed:text-warning aria-pressed:border-warning/30",
  },
  feriado: {
    badge: "success",
    tile: "bg-success/10 text-success",
    dot: "bg-success",
    chip: "aria-pressed:bg-success/12 aria-pressed:text-success aria-pressed:border-success/30",
  },
  aula_extra: {
    badge: "secondary",
    tile: "bg-primary/10 text-primary",
    dot: "bg-primary",
    chip: "aria-pressed:bg-primary/10 aria-pressed:text-primary aria-pressed:border-primary/30",
  },
  outro: {
    badge: "muted",
    tile: "bg-muted text-muted-foreground",
    dot: "bg-muted-foreground",
    chip: "aria-pressed:bg-muted aria-pressed:text-foreground aria-pressed:border-foreground/20",
  },
};

/** Aceita variações comuns na importação rápida ("Aula extra", "trabalho", "evento"...). */
export function parseEventKind(raw: string): EventKind | null {
  const v = raw
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, " ");
  const map: Record<string, EventKind> = {
    prova: "prova",
    avaliacao: "prova",
    exame: "prova",
    teste: "prova",
    entrega: "entrega",
    trabalho: "entrega",
    prazo: "entrega",
    feriado: "feriado",
    recesso: "feriado",
    "aula extra": "aula_extra",
    aula: "aula_extra",
    reposicao: "aula_extra",
    outro: "outro",
    evento: "outro",
  };
  return map[v] ?? null;
}
