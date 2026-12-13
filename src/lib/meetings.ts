import { APP_TIMEZONE } from "@/lib/env";

// Reuniões e assembleias: rótulos compartilhados entre o portal e o painel.

export const MEETING_KINDS = ["assembleia", "representacao", "coordenacao", "outra"] as const;
export type MeetingKind = (typeof MEETING_KINDS)[number];

export const MEETING_KIND_LABEL: Record<string, string> = {
  assembleia: "Assembleia da turma",
  representacao: "Reunião da representação",
  coordenacao: "Reunião com a coordenação",
  outra: "Reunião",
};

export const MEETING_STATUSES = ["agendada", "realizada", "cancelada"] as const;
export type MeetingStatus = (typeof MEETING_STATUSES)[number];

export const MEETING_STATUS_LABEL: Record<string, string> = {
  agendada: "Agendada",
  realizada: "Realizada",
  cancelada: "Cancelada",
};

export const ITEM_STATUS_LABEL: Record<string, string> = {
  sugerido: "Sugestão",
  pauta: "Na pauta",
  recusado: "Fora da pauta",
};

/** Aceita sugestões agora? (mesma regra da policy "agenda: suggest"). */
export function acceptsSuggestions(m: { status: string; suggestions_open: boolean; starts_at: string }, now = new Date()) {
  return m.status === "agendada" && m.suggestions_open && new Date(m.starts_at) > now;
}

const longDate = new Intl.DateTimeFormat("pt-BR", {
  timeZone: APP_TIMEZONE,
  weekday: "long",
  day: "numeric",
  month: "long",
});
const hour = new Intl.DateTimeFormat("pt-BR", { timeZone: APP_TIMEZONE, hour: "2-digit", minute: "2-digit" });

/** "quinta-feira, 18 de fevereiro · 19:00" */
export function formatMeetingWhen(iso: string): string {
  const d = new Date(iso);
  return `${longDate.format(d)} · ${hour.format(d)}`;
}

const dayNum = new Intl.DateTimeFormat("pt-BR", { timeZone: APP_TIMEZONE, day: "2-digit" });
const monthShort = new Intl.DateTimeFormat("pt-BR", { timeZone: APP_TIMEZONE, month: "short" });

/** Partes para o "bloco de data" do cartão: { day: "18", month: "fev" }. */
export function dateBlock(iso: string): { day: string; month: string } {
  const d = new Date(iso);
  return { day: dayNum.format(d), month: monthShort.format(d).replace(".", "") };
}
