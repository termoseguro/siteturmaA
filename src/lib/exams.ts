/**
 * Matéria das provas: tipos de prova, nomes e formatação de data.
 * Modelo documentado em docs/materia-das-provas.md (o bot do WhatsApp publica no mesmo formato).
 * Este arquivo é só dados + funções puras (roda no servidor e no navegador).
 */

import { WEEKDAYS, MONTHS, capitalize, zonedParts } from "@/lib/calendar/dates";

export const EXAM_KINDS = ["p1", "p2", "p3", "pf", "recuperatoria", "extraordinaria", "outra"] as const;
export type ExamKind = (typeof EXAM_KINDS)[number];

export const EXAM_KIND_LABEL: Record<ExamKind, string> = {
  p1: "P1",
  p2: "P2",
  p3: "P3",
  pf: "Prova final",
  recuperatoria: "Recuperatória",
  extraordinaria: "Extraordinária",
  outra: "Outra",
};

/** Ordem dentro de cada matéria (é também a ordem do semestre). */
export const EXAM_KIND_ORDER: Record<string, number> = Object.fromEntries(EXAM_KINDS.map((k, i) => [k, i]));

export const isExamKind = (v: unknown): v is ExamKind => typeof v === "string" && (EXAM_KINDS as readonly string[]).includes(v);

/** "P1", "P2 · prática", "Prova final", "OSCE"... Igual a public.exam_display_name() no banco. */
export function examName(kind: string, label: string | null): string {
  if (kind === "outra") return label || "Prova";
  const base = isExamKind(kind) ? EXAM_KIND_LABEL[kind] : "Prova";
  return label ? `${base} · ${label}` : base;
}

/** Sigla curta para o quadradinho da prova: "P1", "PF", "REC"... */
export function examTag(kind: string, label?: string | null): string {
  switch (kind) {
    case "p1":
    case "p2":
    case "p3":
      return kind.toUpperCase();
    case "pf":
      return "PF";
    case "recuperatoria":
      return "REC";
    case "extraordinaria":
      return "EXT";
    default:
      // "OSCE" → "OSC"; sem nome → "P".
      return (label ?? "P").normalize("NFD").replace(/[^A-Za-z0-9]/g, "").slice(0, 3).toUpperCase() || "P";
  }
}

export type ExamWhen = {
  /** Data no fuso da turma (YYYY-MM-DD), ou null se ainda não divulgada. */
  ymd: string | null;
  /** "Sexta, 20 de março" */
  dateLabel: string | null;
  /** "08:00 às 10:00", "08:00" ou null (dia inteiro / sem data). */
  timeLabel: string | null;
};

export function examWhen(
  e: { starts_at: string | null; ends_at: string | null; all_day: boolean },
  timeZone: string,
): ExamWhen {
  if (!e.starts_at) return { ymd: null, dateLabel: null, timeLabel: null };
  const s = zonedParts(e.starts_at, timeZone);
  const [, m, d] = s.ymd.split("-").map(Number);
  const weekday = WEEKDAYS[new Date(Date.UTC(s.year, s.month - 1, s.day)).getUTCDay()];
  const dateLabel = capitalize(`${weekday}, ${d} de ${MONTHS[m - 1]}`);
  if (e.all_day) return { ymd: s.ymd, dateLabel, timeLabel: null };
  const end = e.ends_at ? zonedParts(e.ends_at, timeZone) : null;
  const timeLabel = end && end.ymd === s.ymd ? `${s.hm} às ${end.hm}` : s.hm;
  return { ymd: s.ymd, dateLabel, timeLabel };
}
