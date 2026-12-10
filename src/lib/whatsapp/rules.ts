/**
 * Regras puras do bot (sem banco, sem rede, sem imports): janela de silêncio,
 * tetos, backoff, intervalos e identificação de número. Ficam isoladas para
 * serem testadas com `node --test` (tests/whatsapp.test.mjs) sem dependências.
 */

export type QuietWindow = { start: number; end: number };

/** "22-7" → { start: 22, end: 7 }. Vazio, "off" ou inválido → sem janela. */
export function parseQuietHours(raw: string | undefined | null): QuietWindow | null {
  const m = (raw ?? "").trim().match(/^(\d{1,2})\s*-\s*(\d{1,2})$/);
  if (!m) return null;
  const start = Number(m[1]);
  const end = Number(m[2]);
  if (start > 23 || end > 23 || start === end) return null;
  return { start, end };
}

/** Hora local (0-23) de um instante num fuso IANA (ex.: America/Sao_Paulo). */
export function localHour(date: Date, timeZone: string): number {
  const h = new Intl.DateTimeFormat("en-US", { timeZone, hour: "numeric", hourCycle: "h23" }).format(date);
  return Number(h) % 24;
}

/** Está dentro da janela de silêncio? A janela pode atravessar a meia-noite (22-7). */
export function isQuietHour(date: Date, timeZone: string, window: QuietWindow | null): boolean {
  if (!window) return false;
  const h = localHour(date, timeZone);
  return window.start < window.end ? h >= window.start && h < window.end : h >= window.start || h < window.end;
}

/** Quantas ainda cabem nos tetos (nunca negativo). */
export function remainingQuota(sentLastHour: number, sentLastDay: number, maxPerHour: number, maxPerDay: number): number {
  return Math.max(0, Math.min(maxPerHour - sentLastHour, maxPerDay - sentLastDay));
}

export const MAX_ATTEMPTS = 5;
const BACKOFF_SECONDS = [60, 300, 900, 3600];

/** Espera antes da próxima tentativa, pela quantidade de tentativas já feitas (1, 2, ...). */
export function backoffSeconds(attempts: number): number {
  const i = Math.min(Math.max(attempts, 1), BACKOFF_SECONDS.length) - 1;
  return BACKOFF_SECONDS[i];
}

/** Intervalo aleatório em segundos (inteiro) entre min e max, inclusive. */
export function randomDelaySeconds(min: number, max: number, random: () => number = Math.random): number {
  const lo = Math.max(0, Math.min(min, max));
  const hi = Math.max(lo, Math.max(min, max));
  return lo + Math.floor(random() * (hi - lo + 1));
}

/** "Digitando..." proporcional ao tamanho da mensagem, entre 1 e 5 s (o delayTyping da Z-API). */
export function typingSeconds(message: string): number {
  return Math.min(5, Math.max(1, Math.round(message.length / 60)));
}

/** Id de grupo da Z-API: "120363019502650977-group" (ou o formato antigo "5511...-1623281429-group"). */
export function isGroupId(id: string): boolean {
  return /^\d[\d-]{8,60}-group$/.test(id) || /@g\.us$/.test(id);
}

/** Mascara telefone/lid para log: "5545999998888" → "5545•••••88". Grupos passam como estão. */
export function maskPhone(value: string | null | undefined): string {
  if (!value) return "?";
  if (isGroupId(value)) return value;
  const digits = value.replace(/@.*$/, "");
  if (digits.length <= 6) return "•••";
  return `${digits.slice(0, 4)}${"•".repeat(Math.max(3, digits.length - 6))}${digits.slice(-2)}`;
}

/**
 * Variações em E.164 de um número vindo do WhatsApp (só dígitos), para achar o aluno.
 * Brasil: o WhatsApp às vezes manda celular sem o 9 extra (55 + DDD + 8 dígitos),
 * então testamos com e sem ele. Paraguai (+595) e outros países: o número como veio.
 */
export function phoneCandidates(raw: string): string[] {
  const digits = raw.replace(/@.*$/, "").replace(/\D/g, "");
  if (digits.length < 8 || digits.length > 15) return [];
  const out = new Set<string>([`+${digits}`]);
  if (digits.startsWith("55")) {
    const ddd = digits.slice(2, 4);
    const rest = digits.slice(4);
    if (rest.length === 8 && /^[6-9]/.test(rest)) out.add(`+55${ddd}9${rest}`);
    if (rest.length === 9 && rest.startsWith("9")) out.add(`+55${ddd}${rest.slice(1)}`);
  }
  return [...out];
}

/** Recorta texto para guardar/mostrar (erro da API, prévia na fila). */
export function clip(text: string, max: number): string {
  const t = text.replace(/\s+/g, " ").trim();
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
}
