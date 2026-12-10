/**
 * Datas do calendário sem depender do fuso do servidor nem do navegador.
 *
 * - "Dia" é sempre uma string "AAAA-MM-DD" já no fuso da turma.
 * - A conversão instante ↔ fuso usa Intl (o fuso vem de APP_TIMEZONE, passado por quem chama).
 * - Rótulos em português ficam em tabelas fixas: o mesmo texto no servidor e no navegador
 *   (o Intl de cada ambiente abrevia diferente e causaria erro de hidratação).
 */

export const MONTHS = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];
export const MONTHS_SHORT = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
export const WEEKDAYS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
export const WEEKDAYS_SHORT = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

const DAY_MS = 86_400_000;
const YMD = /^(\d{4})-(\d{2})-(\d{2})$/;

/** "AAAA-MM-DD" → milissegundos UTC à meia-noite (aritmética de dias sem fuso). */
export function ymdToUtc(ymd: string): number {
  const m = YMD.exec(ymd);
  if (!m) return Number.NaN;
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

export function utcToYmd(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

export function addDays(ymd: string, days: number): string {
  return utcToYmd(ymdToUtc(ymd) + days * DAY_MS);
}

/** Dias de `from` até `to` (positivo se `to` for depois). */
export function diffDays(from: string, to: string): number {
  return Math.round((ymdToUtc(to) - ymdToUtc(from)) / DAY_MS);
}

/** 0 = domingo. */
export function weekdayOf(ymd: string): number {
  return new Date(ymdToUtc(ymd)).getUTCDay();
}

export function isValidYmd(ymd: string): boolean {
  const ms = ymdToUtc(ymd);
  return Number.isFinite(ms) && utcToYmd(ms) === ymd;
}

export function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** "10 mar" */
export function shortDate(ymd: string): string {
  const [, m, d] = ymd.split("-").map(Number);
  return `${d} ${MONTHS_SHORT[m - 1]}`;
}

/** "quarta, 10 de março" */
export function longDate(ymd: string): string {
  const [, m, d] = ymd.split("-").map(Number);
  return `${WEEKDAYS[weekdayOf(ymd)]}, ${d} de ${MONTHS[m - 1]}`;
}

/** Cabeçalho de dia na agenda: "Hoje", "Amanhã", "Ontem" ou "quarta, 10 de março". */
export function relativeDayLabel(ymd: string, today: string): string {
  const diff = diffDays(today, ymd);
  if (diff === 0) return "Hoje";
  if (diff === 1) return "Amanhã";
  if (diff === -1) return "Ontem";
  const label = capitalize(longDate(ymd));
  const sameYear = ymd.slice(0, 4) === today.slice(0, 4);
  return sameYear ? label : `${label} de ${ymd.slice(0, 4)}`;
}

// ----- Instante ↔ fuso da turma ---------------------------------------------------

const partsCache = new Map<string, Intl.DateTimeFormat>();

function partsFormatter(timeZone: string) {
  let f = partsCache.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    });
    partsCache.set(timeZone, f);
  }
  return f;
}

export type ZonedParts = { ymd: string; hm: string; year: number; month: number; day: number; hour: number; minute: number; second: number };

/** Instante → data e hora no fuso informado. */
export function zonedParts(instant: Date | string | number, timeZone: string): ZonedParts {
  const date = instant instanceof Date ? instant : new Date(instant);
  const p: Record<string, string> = {};
  for (const part of partsFormatter(timeZone).formatToParts(date)) p[part.type] = part.value;
  const year = Number(p.year);
  const month = Number(p.month);
  const day = Number(p.day);
  const hour = Number(p.hour) % 24;
  const minute = Number(p.minute);
  const second = Number(p.second);
  const pad = (n: number) => String(n).padStart(2, "0");
  return {
    ymd: `${year}-${pad(month)}-${pad(day)}`,
    hm: `${pad(hour)}:${pad(minute)}`,
    year,
    month,
    day,
    hour,
    minute,
    second,
  };
}

/** Diferença (ms) entre o relógio do fuso e o UTC naquele instante. São Paulo = -3h. */
export function zoneOffsetMs(instant: number, timeZone: string): number {
  const p = zonedParts(instant, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUtc - Math.floor(instant / 1000) * 1000;
}

/** Data + hora de parede no fuso da turma → instante UTC (ISO). Ex.: ("2027-03-10", "14:00"). */
export function zonedToUtcIso(ymd: string, hm: string, timeZone: string): string {
  const [h, min] = hm.split(":").map(Number);
  const wall = ymdToUtc(ymd) + (h * 60 + min) * 60_000;
  // Duas passadas resolvem a virada de horário de verão (quando o fuso tiver).
  let guess = wall - zoneOffsetMs(wall, timeZone);
  guess = wall - zoneOffsetMs(guess, timeZone);
  return new Date(guess).toISOString();
}

export function todayYmd(timeZone: string, now = new Date()): string {
  return zonedParts(now, timeZone).ymd;
}
