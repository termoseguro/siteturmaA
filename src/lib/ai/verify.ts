/**
 * Verificador anti-alucinação: toda data, horário, dia da semana, mês e número
 * que a IA escreveu precisa aparecer nos dados que o portal devolveu (ou na
 * própria pergunta). Se algo não bate, a resposta da IA é descartada e o bot
 * manda os dados do portal formatados pelo código.
 * Puro (sem imports) para testar com `node --test`.
 */

export type Grounding = { ok: boolean; unsupported: string[] };

const MONTHS = ["janeiro", "fevereiro", "marco", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
/** Abreviações que também são palavras comuns (mar, set, dez) não contam. */
const MONTH_ABBR = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const WEEKDAYS: [RegExp, string][] = [
  [/\bdom(ingo)?\b/, "dom"],
  [/\bseg(unda)?(-feira)?\b/, "seg"],
  [/\bterca(-feira)?\b/, "ter"], // "ter" sozinho é verbo ("vai ter prova")
  [/\bqua(rta)?(-feira)?\b/, "qua"],
  [/\bqui(nta)?(-feira)?\b/, "qui"],
  [/\bsex(ta)?(-feira)?\b/, "sex"],
  [/\bsab(ado)?\b/, "sab"],
];

/** Minúsculas, sem acento, sem formatação do WhatsApp. */
function plain(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[*_~`]/g, "");
}

const pad = (n: number) => String(n).padStart(2, "0");

type Facts = {
  dates: Set<string>; // "15/12"
  times: Set<string>; // "08:30"
  months: Set<number>; // 1..12
  weekdays: Set<string>; // "seg"
  numbers: number[];
};

const DATE_RE = /\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/g;
const DATE_WORDS_RE = /\b(\d{1,2})(?:º|o)? de (janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)\b/g;
const TIME_RE = /\b(\d{1,2})(?::(\d{2})|h(\d{2})?)(?![\d/])/g;
const NUMBER_RE = /\d[\d.,]*/g;

/** "2.290.000" → 2290000; "1.234,56" → 1234.56; "5,92" → 5.92; "2026" → 2026. */
export function parseLocaleNumber(raw: string): number | null {
  const s = raw.replace(/[.,]+$/, "");
  if (!s) return null;
  let n: number;
  if (s.includes(",")) n = Number(s.replace(/\./g, "").replace(",", "."));
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) n = Number(s.replace(/\./g, ""));
  else n = Number(s);
  return Number.isFinite(n) ? n : null;
}

function extract(text: string): Facts {
  let t = plain(text);
  const facts: Facts = { dates: new Set(), times: new Set(), months: new Set(), weekdays: new Set(), numbers: [] };

  t = t.replace(DATE_WORDS_RE, (_m, d: string, month: string) => {
    const mo = MONTHS.indexOf(month) + 1;
    facts.dates.add(`${pad(Number(d))}/${pad(mo)}`);
    facts.months.add(mo);
    return " ";
  });
  t = t.replace(DATE_RE, (m, d: string, mo: string, y?: string) => {
    const day = Number(d);
    const month = Number(mo);
    if (day < 1 || day > 31 || month < 1 || month > 12) return m;
    facts.dates.add(`${pad(day)}/${pad(month)}`);
    facts.months.add(month);
    if (y) facts.numbers.push(Number(y.length === 2 ? `20${y}` : y));
    return " ";
  });
  t = t.replace(TIME_RE, (m, h: string, mm?: string, mm2?: string) => {
    const hour = Number(h);
    const min = Number(mm ?? mm2 ?? "0");
    if (hour > 23 || min > 59) return m;
    facts.times.add(`${pad(hour)}:${pad(min)}`);
    return " ";
  });
  MONTHS.forEach((name, i) => {
    if (new RegExp(`\\b${name}\\b`).test(t)) facts.months.add(i + 1);
  });
  MONTH_ABBR.forEach((abbr, i) => {
    if (new RegExp(`\\b${abbr}\\b\\.?(?!\\w)`).test(t) && !["mar", "set", "dez"].includes(abbr)) facts.months.add(i + 1);
  });
  for (const [re, key] of WEEKDAYS) if (re.test(t)) facts.weekdays.add(key);
  for (const m of t.matchAll(NUMBER_RE)) {
    const n = parseLocaleNumber(m[0]);
    if (n !== null) facts.numbers.push(n);
  }
  return facts;
}

/** Números até este valor são livres (contagens: "2 provas", "1 aviso"). */
const FREE_NUMBER_MAX = 2;

function numberSupported(n: number, pool: number[]): boolean {
  if (n <= FREE_NUMBER_MAX && Number.isInteger(n)) return true;
  return pool.some((p) => p === n || (n >= 100 && Math.abs(p - n) < 1));
}

/**
 * Confere a resposta contra as fontes. `sources` = textos devolvidos pelas
 * ferramentas + contexto (data de hoje) + a pergunta do aluno.
 */
export function checkGrounding(answer: string, sources: string[]): Grounding {
  const a = extract(answer);
  const s = extract(sources.join("\n"));
  const unsupported: string[] = [];

  for (const d of a.dates) if (!s.dates.has(d)) unsupported.push(d);
  for (const t of a.times) if (!s.times.has(t)) unsupported.push(t);
  for (const m of a.months) if (!s.months.has(m)) unsupported.push(MONTHS[m - 1]);
  for (const w of a.weekdays) if (!s.weekdays.has(w)) unsupported.push(w);
  for (const n of a.numbers) if (!numberSupported(n, s.numbers)) unsupported.push(String(n));

  // Datas e horários que aparecem juntos na resposta precisam aparecer juntos numa
  // mesma linha do portal. Pega a troca de itens: "Histologia começa às 09:10"
  // quando 09:10 é o fim da aula de Fisiologia, na linha de cima.
  const lines = sources.join("\n").split("\n").map(extract);
  for (const clause of answer.split(/[\n!?;]|\.(?!\d)/)) {
    const c = extract(clause);
    const tokens = [...c.dates, ...c.times];
    if (c.dates.size) tokens.push(...[...c.weekdays].map((w) => `wd:${w}`));
    if (tokens.length < 2) continue;
    const together = lines.some((l) =>
      tokens.every((tk) => (tk.startsWith("wd:") ? l.weekdays.has(tk.slice(3)) : l.dates.has(tk) || l.times.has(tk))),
    );
    if (!together) unsupported.push(`juntos: ${tokens.map((tk) => tk.replace("wd:", "")).join(" + ")}`);
  }

  return { ok: unsupported.length === 0, unsupported };
}
