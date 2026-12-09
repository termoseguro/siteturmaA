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
