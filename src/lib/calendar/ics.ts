import { addDays, zonedParts, zoneOffsetMs } from "@/lib/calendar/dates";
import { EVENT_KIND_LABEL, type EventKind } from "@/lib/calendar/kinds";

/**
 * Gerador iCalendar (RFC 5545) sem dependências.
 * - Linhas terminam em CRLF e são dobradas em 75 octetos (UTF-8), sem partir caracteres.
 * - Textos escapam \ ; , e quebras de linha.
 * - UID estável (id do evento + domínio), SEQUENCE = ics_sequence (o banco incrementa a cada edição).
 * - Horários com TZID + VTIMEZONE quando o fuso da turma tem deslocamento fixo no ano
 *   (São Paulo não tem horário de verão desde 2019); senão, em UTC ("Z"), que também é válido.
 * - Dia inteiro: DTSTART;VALUE=DATE e DTEND exclusivo (dia seguinte ao último).
 */

export type IcsEvent = {
  id: string;
  kind: EventKind;
  title: string;
  description: string | null;
  location: string | null;
  starts_at: string;
  ends_at: string | null;
  all_day: boolean;
  ics_sequence: number;
  canceled_at: string | null;
  created_at: string;
  updated_at: string;
  groupName?: string | null;
};

export type IcsCalendar = {
  name: string;
  description?: string;
  timeZone: string;
  /** Domínio usado no UID (ex.: portal.exemplo.com). */
  uidDomain: string;
  /** Link do portal colocado em cada evento (URL). */
  eventUrl?: string;
  events: IcsEvent[];
  now?: Date;
};

const encoder = new TextEncoder();

/** Escapa TEXT (RFC 5545 §3.3.11). */
export function escapeText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r\n|\r|\n/g, "\\n");
}

/** Dobra uma linha de conteúdo em pedaços de até 75 octetos (§3.1). */
export function foldLine(line: string): string {
  if (encoder.encode(line).length <= 75) return line;
  const out: string[] = [];
  let current = "";
  let bytes = 0;
  let limit = 75; // a 1ª linha tem 75; as seguintes 74 + o espaço inicial
  for (const ch of line) {
    const size = encoder.encode(ch).length;
    if (bytes + size > limit) {
      out.push(current);
      current = "";
      bytes = 0;
      limit = 74;
    }
    current += ch;
    bytes += size;
  }
  out.push(current);
  return out.join("\r\n ");
}

const pad = (n: number, size = 2) => String(n).padStart(size, "0");

function utcStamp(iso: string | Date): string {
  const d = iso instanceof Date ? iso : new Date(iso);
  return (
    `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}` +
    `T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`
  );
}

function localStamp(iso: string, timeZone: string): string {
  const p = zonedParts(iso, timeZone);
  return `${p.ymd.replace(/-/g, "")}T${pad(p.hour)}${pad(p.minute)}${pad(p.second)}`;
}

function formatOffset(ms: number): string {
  const sign = ms < 0 ? "-" : "+";
  const total = Math.abs(Math.round(ms / 60_000));
  return `${sign}${pad(Math.floor(total / 60))}${pad(total % 60)}`;
}

/** Deslocamento fixo do fuso no ano (ou null se houver horário de verão). */
function fixedOffset(timeZone: string, year: number): number | null {
  const samples = [0, 3, 6, 9].map((m) => zoneOffsetMs(Date.UTC(year, m, 15, 12), timeZone));
  const nextYear = zoneOffsetMs(Date.UTC(year + 1, 0, 15, 12), timeZone);
  return samples.every((s) => s === samples[0]) && nextYear === samples[0] ? samples[0] : null;
}

export function buildIcs(cal: IcsCalendar): string {
  const now = cal.now ?? new Date();
  const offset = fixedOffset(cal.timeZone, now.getUTCFullYear());
  const useTzid = offset !== null;
  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Portal da Turma//Calendario//PT-BR",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeText(cal.name)}`,
    `X-WR-TIMEZONE:${cal.timeZone}`,
    // Sugestão de atualização para clientes que respeitam (Apple/Outlook).
    "REFRESH-INTERVAL;VALUE=DURATION:PT6H",
    "X-PUBLISHED-TTL:PT6H",
  ];
  if (cal.description) lines.push(`X-WR-CALDESC:${escapeText(cal.description)}`);

  if (useTzid) {
    const off = formatOffset(offset);
    lines.push(
      "BEGIN:VTIMEZONE",
      `TZID:${cal.timeZone}`,
      "BEGIN:STANDARD",
      "DTSTART:19700101T000000",
      `TZOFFSETFROM:${off}`,
      `TZOFFSETTO:${off}`,
      "END:STANDARD",
      "END:VTIMEZONE",
    );
  }

  for (const ev of cal.events) {
    const summaryPrefix = ev.kind === "outro" ? "" : `${EVENT_KIND_LABEL[ev.kind]}: `;
    const groupSuffix = ev.groupName ? ` (${ev.groupName})` : "";
    lines.push(
      "BEGIN:VEVENT",
      `UID:${ev.id}@${cal.uidDomain}`,
      `DTSTAMP:${utcStamp(now)}`,
      `CREATED:${utcStamp(ev.created_at)}`,
      `LAST-MODIFIED:${utcStamp(ev.updated_at)}`,
      `SEQUENCE:${ev.ics_sequence}`,
    );

    if (ev.all_day) {
      const first = zonedParts(ev.starts_at, cal.timeZone).ymd;
      const lastRaw = ev.ends_at ? zonedParts(ev.ends_at, cal.timeZone).ymd : first;
      const last = lastRaw > first ? lastRaw : first;
      lines.push(
        `DTSTART;VALUE=DATE:${first.replace(/-/g, "")}`,
        `DTEND;VALUE=DATE:${addDays(last, 1).replace(/-/g, "")}`,
        "TRANSP:TRANSPARENT",
      );
    } else {
      // Sem fim: 1 hora (evita evento de duração zero, que alguns apps escondem).
      const endIso = ev.ends_at ?? new Date(new Date(ev.starts_at).getTime() + 3_600_000).toISOString();
      if (useTzid) {
        lines.push(
          `DTSTART;TZID=${cal.timeZone}:${localStamp(ev.starts_at, cal.timeZone)}`,
          `DTEND;TZID=${cal.timeZone}:${localStamp(endIso, cal.timeZone)}`,
        );
      } else {
        lines.push(`DTSTART:${utcStamp(ev.starts_at)}`, `DTEND:${utcStamp(endIso)}`);
      }
      lines.push("TRANSP:OPAQUE");
    }

    lines.push(`SUMMARY:${escapeText(`${summaryPrefix}${ev.title}${groupSuffix}`)}`);
    if (ev.description) lines.push(`DESCRIPTION:${escapeText(ev.description)}`);
    if (ev.location) lines.push(`LOCATION:${escapeText(ev.location)}`);
    lines.push(`CATEGORIES:${escapeText(EVENT_KIND_LABEL[ev.kind])}`);
    if (cal.eventUrl) lines.push(`URL:${cal.eventUrl}`);
    lines.push(`STATUS:${ev.canceled_at ? "CANCELLED" : "CONFIRMED"}`);

    // Lembrete na véspera das provas e entregas (só para eventos ativos).
    if (!ev.canceled_at && (ev.kind === "prova" || ev.kind === "entrega")) {
      lines.push(
        "BEGIN:VALARM",
        "ACTION:DISPLAY",
        `DESCRIPTION:${escapeText(`${EVENT_KIND_LABEL[ev.kind]} amanhã: ${ev.title}`)}`,
        ev.all_day ? "TRIGGER:-PT15H" : "TRIGGER:-P1D",
        "END:VALARM",
      );
    }
    lines.push("END:VEVENT");
  }

  lines.push("END:VCALENDAR");
  return lines.map(foldLine).join("\r\n") + "\r\n";
}
