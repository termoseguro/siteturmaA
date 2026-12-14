// Extrato do banco (CSV ou OFX genérico) → linhas para conferir pagamentos.
// Funciona com qualquer banco: detecta separador, colunas e formato de data/valor.
// Fica só com a representação (tem o nome de quem fez o Pix) e nunca vai para IA.

export type StatementLine = {
  postedOn: string; // AAAA-MM-DD
  amount: number; // positivo = entrada; negativo = saída
  description: string;
  /** Identificador estável para não importar a mesma linha duas vezes. */
  key: string;
};

export type ParseResult = { lines: StatementLine[]; skipped: number; format: "ofx" | "csv" };

const strip = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();

/** "1.234,56", "-1234.56", "R$ 50,37", "(50,00)", "50,00 C", "50,00 D" → número. */
export function parseAmount(raw: string): number | null {
  let s = raw.trim();
  if (!s) return null;
  let sign = 1;
  if (/^\(.*\)$/.test(s)) {
    sign = -1;
    s = s.slice(1, -1);
  }
  if (/\bD$/i.test(s)) sign = -1;
  s = s.replace(/\s*[CD]$/i, "");
  if (s.includes("-")) sign = -1;
  s = s.replace(/[^\d.,]/g, "");
  if (!s) return null;
  const lastComma = s.lastIndexOf(",");
  const lastDot = s.lastIndexOf(".");
  if (lastComma > lastDot) s = s.replace(/\./g, "").replace(",", ".");
  else if (lastDot > lastComma && lastComma >= 0) s = s.replace(/,/g, "");
  else if (lastComma < 0 && /^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
  const n = Number(s);
  return Number.isFinite(n) ? Math.round(sign * n * 100) / 100 : null;
}

/** "14/12/2026", "14-12-26", "2026-12-14", "20261214" → "2026-12-14". */
export function parseDate(raw: string): string | null {
  const s = raw.trim();
  let m = s.match(/^(\d{4})-?(\d{2})-?(\d{2})/);
  if (m) return valid(+m[1], +m[2], +m[3]);
  m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/);
  if (m) {
    const y = m[3].length === 2 ? 2000 + +m[3] : +m[3];
    return valid(y, +m[2], +m[1]);
  }
  return null;
}

function valid(y: number, mo: number, d: number): string | null {
  if (y < 2000 || y > 2100 || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  return `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/** Divide uma linha de CSV respeitando aspas. */
function splitRow(row: string, sep: string): string[] {
  const out: string[] = [];
  let cur = "";
  let quoted = false;
  for (let i = 0; i < row.length; i++) {
    const ch = row[i];
    if (ch === '"') {
      if (quoted && row[i + 1] === '"') {
        cur += '"';
        i++;
      } else quoted = !quoted;
    } else if (ch === sep && !quoted) {
      out.push(cur.trim());
      cur = "";
    } else cur += ch;
  }
  out.push(cur.trim());
  return out;
}

const DATE_COLS = ["data", "date", "dt", "data lancamento", "data do lancamento", "data movimento", "fecha"];
const AMOUNT_COLS = ["valor", "amount", "valor (r$)", "valor r$", "quantia", "monto", "importe"];
const CREDIT_COLS = ["credito", "entrada", "entradas", "credit", "creditos"];
const DEBIT_COLS = ["debito", "saida", "saidas", "debit", "debitos"];
const DESC_COLS = ["descricao", "historico", "description", "lancamento", "memo", "detalhes", "descripcion", "identificacao", "nome"];

function findCol(header: string[], names: string[]): number {
  const h = header.map(strip);
  const exact = h.findIndex((c) => names.includes(c));
  if (exact >= 0) return exact;
  return h.findIndex((c) => names.some((n) => c.startsWith(n)));
}

export function parseCsv(text: string): ParseResult {
  const rows = text
    .replace(/^﻿/, "")
    .split(/\r?\n/)
    .filter((r) => r.trim() !== "");
  if (!rows.length) return { lines: [], skipped: 0, format: "csv" };

  // Separador: o que mais aparece nas primeiras linhas.
  const sample = rows.slice(0, 10).join("\n");
  const sep = [";", "\t", ","].map((s) => [s, sample.split(s).length] as const).sort((a, b) => b[1] - a[1])[0][0];

  // Cabeçalho: primeira linha (nas 15 primeiras) que tenha coluna de data e de valor.
  let headerAt = -1;
  let cols = { date: -1, amount: -1, credit: -1, debit: -1, desc: -1 };
  for (let i = 0; i < Math.min(15, rows.length); i++) {
    const h = splitRow(rows[i], sep);
    const c = {
      date: findCol(h, DATE_COLS),
      amount: findCol(h, AMOUNT_COLS),
      credit: findCol(h, CREDIT_COLS),
      debit: findCol(h, DEBIT_COLS),
      desc: findCol(h, DESC_COLS),
    };
    if (c.date >= 0 && (c.amount >= 0 || c.credit >= 0)) {
      headerAt = i;
      cols = c;
      break;
    }
  }

  const lines: StatementLine[] = [];
  let skipped = 0;
  const seen = new Map<string, number>();
  for (let i = headerAt + 1; i < rows.length; i++) {
    const cells = splitRow(rows[i], sep);
    let date: string | null = null;
    let amount: number | null = null;
    let desc = "";
    if (headerAt >= 0) {
      date = parseDate(cells[cols.date] ?? "");
      if (cols.amount >= 0) amount = parseAmount(cells[cols.amount] ?? "");
      if (amount === null || amount === 0) {
        const cr = cols.credit >= 0 ? parseAmount(cells[cols.credit] ?? "") : null;
        const db = cols.debit >= 0 ? parseAmount(cells[cols.debit] ?? "") : null;
        if (cr) amount = Math.abs(cr);
        else if (db) amount = -Math.abs(db);
      }
      desc = cols.desc >= 0 ? (cells[cols.desc] ?? "") : cells.filter((_, j) => j !== cols.date && j !== cols.amount).join(" ");
    } else {
      // Sem cabeçalho: primeira célula com data, última com valor, o resto é descrição.
      const di = cells.findIndex((c) => parseDate(c));
      const ai = cells.findLastIndex((c, j) => j !== di && /\d/.test(c) && parseAmount(c) !== null);
      date = di >= 0 ? parseDate(cells[di]) : null;
      amount = ai >= 0 ? parseAmount(cells[ai]) : null;
      desc = cells.filter((_, j) => j !== di && j !== ai).join(" ");
    }
    if (!date || amount === null || amount === 0) {
      skipped++;
      continue;
    }
    desc = desc.replace(/\s+/g, " ").trim().slice(0, 300);
    const base = `${date}|${amount.toFixed(2)}|${strip(desc)}`;
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    lines.push({ postedOn: date, amount, description: desc, key: `csv:${base}|${n}` });
  }
  return { lines, skipped, format: "csv" };
}

function ofxTag(block: string, tag: string): string | null {
  const m = block.match(new RegExp(`<${tag}>([^<\\r\\n]*)`, "i"));
  return m ? m[1].trim() : null;
}

export function parseOfx(text: string): ParseResult {
  const blocks = text.split(/<STMTTRN>/i).slice(1);
  const lines: StatementLine[] = [];
  let skipped = 0;
  for (const b of blocks) {
    const date = parseDate(ofxTag(b, "DTPOSTED") ?? "");
    const rawAmount = ofxTag(b, "TRNAMT");
    const amount = rawAmount ? Number(rawAmount.replace(",", ".")) : NaN;
    const desc = [ofxTag(b, "NAME"), ofxTag(b, "MEMO")].filter(Boolean).join(" · ").slice(0, 300);
    const fitid = ofxTag(b, "FITID");
    if (!date || !Number.isFinite(amount) || amount === 0) {
      skipped++;
      continue;
    }
    const value = Math.round(amount * 100) / 100;
    lines.push({
      postedOn: date,
      amount: value,
      description: desc,
      key: fitid ? `ofx:${fitid}|${date}|${value.toFixed(2)}` : `ofx:${date}|${value.toFixed(2)}|${strip(desc)}`,
    });
  }
  return { lines, skipped, format: "ofx" };
}

export function parseStatement(text: string): ParseResult {
  return /<OFX>|<STMTTRN>/i.test(text) ? parseOfx(text) : parseCsv(text);
}

// ----- Casar entradas do extrato com pagamentos de vaquinha -------------------

export type PaymentCandidate = {
  fundId: string;
  fundTitle: string;
  studentId: string;
  studentName: string;
  expected: number;
  fundCreatedAt: string;
};

/** Valor esperado de um participante: valor por pessoa + centavo único (se a vaquinha usa). */
export function expectedAmount(
  fund: { amount_per_person: number | null; unique_cents: boolean; currency: string },
  refCents: number | null,
): number | null {
  if (fund.amount_per_person === null) return null;
  const cents = fund.unique_cents && fund.currency !== "PYG" && refCents ? refCents / 100 : 0;
  return Math.round((fund.amount_per_person + cents) * 100) / 100;
}

/**
 * Quem pode ser o dono desta entrada: valor idêntico ao esperado e pago depois que a vaquinha abriu.
 * Com centavos únicos costuma sobrar uma pessoa só; sem eles, a lista ajuda a escolher pelo nome.
 */
export function candidatesFor(line: { amount: number; postedOn: string; description: string }, all: PaymentCandidate[]): PaymentCandidate[] {
  if (line.amount <= 0) return [];
  const desc = strip(line.description);
  return all
    .filter((c) => Math.abs(c.expected - line.amount) < 0.005 && line.postedOn >= c.fundCreatedAt.slice(0, 10))
    .map((c) => ({ c, score: nameScore(desc, c.studentName) }))
    .sort((a, b) => b.score - a.score)
    .map((x) => x.c);
}

/** Quantas partes do nome do aluno aparecem na descrição do extrato (ajuda a ordenar). */
export function nameScore(desc: string, name: string): number {
  return strip(name)
    .split(/\s+/)
    .filter((p) => p.length > 2 && desc.includes(p)).length;
}
