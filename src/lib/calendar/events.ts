import { zonedParts } from "@/lib/calendar/dates";
import type { EventKind } from "@/lib/calendar/kinds";

/**
 * Convenção de gravação (calendar_events):
 * - Evento com hora: starts_at/ends_at são instantes reais.
 * - Dia inteiro (all_day): starts_at = meia-noite do 1º dia no fuso da turma;
 *   ends_at = meia-noite do ÚLTIMO dia (ou null quando é um dia só).
 */

export type EventRow = {
  id: string;
  kind: EventKind;
  title: string;
  description: string | null;
  location: string | null;
  starts_at: string;
  ends_at: string | null;
  all_day: boolean;
  canceled_at: string | null;
  practical_group_id: string | null;
};

/** Evento já "traduzido" para o fuso da turma, pronto para ir a um Client Component. */
export type CalendarItem = {
  id: string;
  kind: EventKind;
  title: string;
  description: string | null;
  location: string | null;
  groupId: string | null;
  groupName: string | null;
  allDay: boolean;
  /** Primeiro dia (AAAA-MM-DD, fuso da turma). */
  day: string;
  /** Último dia (igual a `day` quando é um dia só). */
  endDay: string;
  /** "14:00" ou "14:00–16:00"; null em dia inteiro. */
  time: string | null;
  canceled: boolean;
};

export function toCalendarItem(row: EventRow, timeZone: string, groupNames: Map<string, string>): CalendarItem {
  const start = zonedParts(row.starts_at, timeZone);
  const end = row.ends_at ? zonedParts(row.ends_at, timeZone) : null;
  const endDay = end && end.ymd > start.ymd ? end.ymd : start.ymd;

  let time: string | null = null;
  if (!row.all_day) {
    time = end && end.ymd === start.ymd && end.hm !== start.hm ? `${start.hm}–${end.hm}` : start.hm;
  }

  return {
    id: row.id,
    kind: row.kind,
    title: row.title,
    description: row.description,
    location: row.location,
    groupId: row.practical_group_id,
    groupName: row.practical_group_id ? (groupNames.get(row.practical_group_id) ?? "Grupo") : null,
    allDay: row.all_day,
    day: start.ymd,
    endDay,
    time,
    canceled: row.canceled_at !== null,
  };
}
