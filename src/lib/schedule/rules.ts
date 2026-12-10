/**
 * Regras puras de horários e faltas (sem banco, sem rede, sem imports).
 * Rodam no servidor e no navegador (prévia da importação, sugestões do faltômetro)
 * e são testadas com `node --test` (tests/schedule.test.mjs).
 *
 * Convenções:
 * - Dia da semana: 0 = domingo ... 6 = sábado (igual a class_schedule.weekday).
 * - Hora: "HH:MM" no fuso da turma (o Postgres devolve "HH:MM:SS"; use hm()).
 * - Unidade de falta: "aula" = hora-aula. Um horário de 2h conta 2 (ver classUnits).
 */

// ----- Dias e horas -----------------------------------------------------------------

/** Ordem de exibição: segunda primeiro, domingo por último. */
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

export const WEEKDAY_NAMES = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
export const WEEKDAY_SHORT = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

/** Sem acento, minúsculo, espaços simples. */
export function normalizeText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

const WEEKDAY_TOKENS: Record<string, number> = {
  dom: 0,
  domingo: 0,
  seg: 1,
  segunda: 1,
  "2a": 1,
  ter: 2,
  terca: 2,
  "3a": 2,
  qua: 3,
  quarta: 3,
  "4a": 3,
  qui: 4,
  quinta: 4,
  "5a": 4,
  sex: 5,
  sexta: 5,
  "6a": 5,
  sab: 6,
  sabado: 6,
};

/** "seg", "Segunda-feira", "sáb", "2ª" → 0..6. Desconhecido → null. */
export function parseWeekday(raw: string): number | null {
  const v = normalizeText(raw)
    .replace(/\./g, "")
    .replace(/ª|º/g, "a")
    .replace(/[- ]?feira$/, "");
  return v in WEEKDAY_TOKENS ? WEEKDAY_TOKENS[v] : null;
}

const pad = (n: number) => String(n).padStart(2, "0");

/** "08:00:00" → "08:00". */
export function hm(time: string): string {
  return time.slice(0, 5);
}

export function minutesOf(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

const TIME_PART = "(\\d{1,2})(?:[:h](\\d{2})?)?h?";
const RANGE_RE = new RegExp(`^${TIME_PART}\\s*(?:-|–|a|as|às|ate|até)\\s*${TIME_PART}$`, "i");

/** "08:00-10:00", "8h-10h", "8:00 às 9:40" → { start, end }. */
export function parseTimeRange(raw: string): { start: string; end: string } | null {
  const m = RANGE_RE.exec(raw.trim().replace(/\s+/g, " "));
  if (!m) return null;
  const sh = Number(m[1]);
  const sm = Number(m[2] ?? 0);
  const eh = Number(m[3]);
  const em = Number(m[4] ?? 0);
  if (sh > 23 || eh > 23 || sm > 59 || em > 59) return null;
  const start = `${pad(sh)}:${pad(sm)}`;
  const end = `${pad(eh)}:${pad(em)}`;
  if (end <= start) return null;
  return { start, end };
}

/** Quantas aulas (horas-aula) um horário vale: 2h = 2, 1h40 = 2, 50 min = 1. */
export function classUnits(start: string, end: string): number {
  return Math.max(1, Math.round((minutesOf(end) - minutesOf(start)) / 60));
}

// ----- Faltômetro -------------------------------------------------------------------

export type AbsenceState = "ok" | "atencao" | "estourou";

/** Atenção a partir de 75% do limite. */
export const WARNING_RATIO = 0.75;

/** Limite de faltas: mesma conta da coluna gerada subjects.max_absences. */
export function maxAbsences(totalClasses: number, pct: number): number {
  return Math.floor((totalClasses * pct) / 100);
}

/**
 * Estado da matéria. No limite exato ainda não reprova (atenção, margem zero);
 * estoura quando passa do limite.
 */
export function absenceStatus(used: number, max: number): { state: AbsenceState; ratio: number; remaining: number } {
  const remaining = max - used;
  if (used > max) return { state: "estourou", ratio: max > 0 ? used / max : 1, remaining };
  if (max === 0) return { state: "ok", ratio: 0, remaining };
  const ratio = used / max;
  return { state: ratio >= WARNING_RATIO ? "atencao" : "ok", ratio, remaining };
}

// ----- Agora / próxima aula ---------------------------------------------------------

export type SlotTime = { id: string; weekday: number; start: string; end: string };

/**
 * Aula em andamento e a próxima, a partir de um dia da semana e uma hora "HH:MM".
 * `dayOffset` diz em quantos dias a próxima acontece (0 = hoje).
 */
export function nowAndNext<T extends SlotTime>(
  slots: T[],
  weekday: number,
  time: string,
): { current: T | null; next: { slot: T; dayOffset: number } | null } {
  const byStart = [...slots].sort((a, b) => a.start.localeCompare(b.start));
  const current = byStart.find((s) => s.weekday === weekday && s.start <= time && time < s.end) ?? null;
  for (let offset = 0; offset < 8; offset++) {
    const day = (weekday + offset) % 7;
    const candidate = byStart.find(
      (s) => s.weekday === day && s !== current && (offset > 0 || s.start > time),
    );
    if (candidate) return { current, next: { slot: candidate, dayOffset: offset } };
  }
  return { current, next: null };
}

// ----- Grupos práticos --------------------------------------------------------------

const WHOLE_CLASS = new Set(["", "-", "todos", "todas", "turma", "turma toda", "geral", "t", "teorica", "teoria"]);

/** "", "todos", "turma toda" → turma toda. */
export function isWholeClass(raw: string): boolean {
  return WHOLE_CLASS.has(normalizeText(raw));
}

/** Acha o grupo por "G1", "grupo 1", "1" ou pelo nome exato (sem acento/caixa). */
export function matchGroup<G extends { id: string; name: string }>(raw: string, groups: G[]): G | null {
  const v = normalizeText(raw);
  const exact = groups.find((g) => normalizeText(g.name) === v);
  if (exact) return exact;
  const num = /^(?:g|gp|grupo)?\s*(\d+)$/.exec(v)?.[1];
  if (!num) return null;
  return groups.find((g) => (normalizeText(g.name).match(/\d+/)?.[0] ?? "").replace(/^0+/, "") === num.replace(/^0+/, "")) ?? null;
}

// ----- Importação rápida da grade ---------------------------------------------------

export const SCHEDULE_IMPORT_MAX_LINES = 120;

export type ScheduleLine =
  | {
      ok: true;
      line: number;
      raw: string;
      weekday: number;
      start: string;
      end: string;
      subject: string;
      room: string | null;
      group: string;
    }
  | { ok: false; line: number; raw: string; error: string };

/**
 * Uma linha por aula: "seg; 08:00-10:00; Anatomia; Sala 3; G1".
 * Sala e grupo são opcionais (sem grupo = turma toda). Ponto e vírgula ou tabulação.
 */
export function parseScheduleLine(raw: string, line: number): ScheduleLine | null {
  const text = raw.trim();
  if (!text || text.startsWith("#")) return null;
  const parts = text.split(/\t|;/).map((p) => p.trim());
  if (parts.length < 3) return { ok: false, line, raw: text, error: "Use: dia; início-fim; matéria" };
  const [dayRaw, timeRaw, subjectRaw, roomRaw = "", groupRaw = ""] = parts;

  const weekday = parseWeekday(dayRaw);
  if (weekday === null) return { ok: false, line, raw: text, error: `Dia "${dayRaw}" não reconhecido (seg, ter, qua...)` };
  const range = parseTimeRange(timeRaw);
  if (!range) return { ok: false, line, raw: text, error: `Horário "${timeRaw}" inválido (use 08:00-10:00)` };
  const subject = subjectRaw.replace(/\s+/g, " ");
  if (subject.length < 2) return { ok: false, line, raw: text, error: "Falta a matéria" };
  if (subject.length > 80) return { ok: false, line, raw: text, error: "Nome da matéria muito longo (máx. 80)" };

  return {
    ok: true,
    line,
    raw: text,
    weekday,
    start: range.start,
    end: range.end,
    subject,
    room: roomRaw ? roomRaw.slice(0, 60) : null,
    group: groupRaw,
  };
}

export function parseScheduleImport(text: string): ScheduleLine[] {
  const out: ScheduleLine[] = [];
  text.split(/\r\n|\r|\n/).forEach((raw, i) => {
    const parsed = parseScheduleLine(raw, i + 1);
    if (parsed) out.push(parsed);
  });
  return out;
}

export type ResolvedScheduleLine =
  | {
      ok: true;
      line: number;
      raw: string;
      weekday: number;
      start: string;
      end: string;
      room: string | null;
      subjectName: string;
      /** null = matéria nova (será criada). */
      subjectId: string | null;
      groupId: string | null;
      groupName: string | null;
      key: string;
    }
  | { ok: false; line: number; raw: string; error: string };

/** Chave de duplicado: mesmo dia, horário, matéria e grupo. */
export function slotKey(weekday: number, start: string, end: string, subjectName: string, groupId: string | null): string {
  return `${weekday}|${start}|${end}|${normalizeText(subjectName)}|${groupId ?? ""}`;
}

/** Liga as linhas às matérias e grupos já cadastrados. O mesmo código roda na prévia e no servidor. */
export function resolveSchedule<S extends { id: string; name: string }, G extends { id: string; name: string }>(
  lines: ScheduleLine[],
  subjects: S[],
  groups: G[],
): ResolvedScheduleLine[] {
  const subjectByName = new Map(subjects.map((s) => [normalizeText(s.name), s]));
  return lines.map((l) => {
    if (!l.ok) return l;
    let groupId: string | null = null;
    let groupName: string | null = null;
    if (!isWholeClass(l.group)) {
      const g = matchGroup(l.group, groups);
      if (!g) return { ok: false, line: l.line, raw: l.raw, error: `Grupo "${l.group}" não existe neste semestre` };
      groupId = g.id;
      groupName = g.name;
    }
    const known = subjectByName.get(normalizeText(l.subject));
    const subjectName = known?.name ?? l.subject;
    return {
      ok: true,
      line: l.line,
      raw: l.raw,
      weekday: l.weekday,
      start: l.start,
      end: l.end,
      room: l.room,
      subjectName,
      subjectId: known?.id ?? null,
      groupId,
      groupName,
      key: slotKey(l.weekday, l.start, l.end, subjectName, groupId),
    };
  });
}

/** Carga estimada de uma matéria nova: horas por semana × semanas do semestre. */
export function estimateTotalClasses(weeklyUnits: number, semesterDays: number): number {
  return Math.max(1, weeklyUnits * Math.max(1, Math.round(semesterDays / 7)));
}
