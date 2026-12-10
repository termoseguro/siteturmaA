import { isValidYmd } from "@/lib/calendar/dates";
import { parseEventKind, type EventKind } from "@/lib/calendar/kinds";

/**
 * Importação rápida do calendário: uma linha por evento.
 *
 *   dd/mm/aaaa; tipo; título
 *   dd/mm/aaaa 14:00; prova; Anatomia I; Sala 204
 *   dd/mm/aaaa 08:00-10:00; aula extra; Revisão
 *
 * Separador: ponto e vírgula ou tabulação (colar de planilha funciona).
 * Linhas vazias e começadas com # são ignoradas. Mesmo código roda na prévia (navegador)
 * e na gravação (servidor), então o que a prévia mostra é o que será salvo.
 */

export const IMPORT_MAX_LINES = 200;

export type ParsedLine =
  | {
      ok: true;
      line: number;
      raw: string;
      day: string;
      startTime: string | null;
      endTime: string | null;
      kind: EventKind;
      title: string;
      location: string | null;
    }
  | { ok: false; line: number; raw: string; error: string };

const DATE_RE = /^(\d{1,2})\/(\d{1,2})(?:\/(\d{2}|\d{4}))?(?:\s+(\d{1,2})[:h](\d{2})(?:\s*(?:-|–|a|às)\s*(\d{1,2})[:h](\d{2}))?)?$/i;

const pad = (n: number) => String(n).padStart(2, "0");

function validTime(h: number, m: number) {
  return h >= 0 && h <= 23 && m >= 0 && m <= 59;
}

export function parseImportLine(raw: string, line: number, defaultYear: number): ParsedLine | null {
  const text = raw.trim();
  if (!text || text.startsWith("#")) return null;

  const parts = text.split(/\t|;/).map((p) => p.trim());
  if (parts.length < 3) {
    return { ok: false, line, raw: text, error: "Use: data; tipo; título" };
  }
  const [dateRaw, kindRaw, titleRaw, locationRaw] = parts;

  const m = DATE_RE.exec(dateRaw);
  if (!m) return { ok: false, line, raw: text, error: `Data "${dateRaw}" não reconhecida (use dd/mm/aaaa)` };
  const day = Number(m[1]);
  const month = Number(m[2]);
  let year = m[3] ? Number(m[3]) : defaultYear;
  if (year < 100) year += 2000;
  const ymd = `${year}-${pad(month)}-${pad(day)}`;
  if (!isValidYmd(ymd)) return { ok: false, line, raw: text, error: `Data "${dateRaw}" não existe` };

  let startTime: string | null = null;
  let endTime: string | null = null;
  if (m[4]) {
    const sh = Number(m[4]);
    const sm = Number(m[5]);
    if (!validTime(sh, sm)) return { ok: false, line, raw: text, error: "Hora inválida" };
    startTime = `${pad(sh)}:${pad(sm)}`;
    if (m[6]) {
      const eh = Number(m[6]);
      const em = Number(m[7]);
      if (!validTime(eh, em)) return { ok: false, line, raw: text, error: "Hora final inválida" };
      endTime = `${pad(eh)}:${pad(em)}`;
      if (endTime <= startTime) return { ok: false, line, raw: text, error: "A hora final vem antes da inicial" };
    }
  }

  const kind = parseEventKind(kindRaw);
  if (!kind) {
    return {
      ok: false,
      line,
      raw: text,
      error: `Tipo "${kindRaw}" desconhecido (prova, entrega, feriado, aula extra ou outro)`,
    };
  }

  const title = titleRaw.replace(/\s+/g, " ");
  if (title.length < 2) return { ok: false, line, raw: text, error: "Falta o título" };
  if (title.length > 120) return { ok: false, line, raw: text, error: "Título muito longo (máx. 120)" };

  const location = locationRaw ? locationRaw.slice(0, 120) : null;
  return { ok: true, line, raw: text, day: ymd, startTime, endTime, kind, title, location: location || null };
}

export function parseImport(text: string, defaultYear: number): ParsedLine[] {
  const out: ParsedLine[] = [];
  text.split(/\r\n|\r|\n/).forEach((raw, i) => {
    const parsed = parseImportLine(raw, i + 1, defaultYear);
    if (parsed) out.push(parsed);
  });
  return out;
}

/** Chave para detectar duplicados (mesmo dia + mesmo título, sem acento/caixa). */
export function duplicateKey(day: string, title: string): string {
  return `${day}|${title
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim()}`;
}
