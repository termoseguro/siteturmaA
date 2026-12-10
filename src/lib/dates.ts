import { APP_TIMEZONE } from "@/lib/env";

const dateTime = new Intl.DateTimeFormat("pt-BR", {
  timeZone: APP_TIMEZONE,
  weekday: "short",
  day: "2-digit",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

const dateOnly = new Intl.DateTimeFormat("pt-BR", {
  timeZone: APP_TIMEZONE,
  weekday: "short",
  day: "2-digit",
  month: "short",
});

/** Formata no fuso da turma (padrão America/Sao_Paulo), não no do servidor. */
export function formatDateTime(iso: string, allDay = false): string {
  return (allDay ? dateOnly : dateTime).format(new Date(iso));
}

export function formatDate(iso: string): string {
  return dateOnly.format(new Date(iso));
}

const shortDate = new Intl.DateTimeFormat("pt-BR", { timeZone: APP_TIMEZONE, day: "numeric", month: "short" });

/** "agora", "há 5 min", "há 3 h", "ontem", "12 de dez." — para o mural. */
export function timeAgo(iso: string, now = new Date()): string {
  const diff = Math.max(0, now.getTime() - new Date(iso).getTime());
  const min = Math.floor(diff / 60_000);
  if (min < 1) return "agora";
  if (min < 60) return `há ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `há ${h} h`;
  if (h < 48) return "ontem";
  return shortDate.format(new Date(iso)).replace(".", "");
}
