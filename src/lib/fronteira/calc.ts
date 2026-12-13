/**
 * Calculadora simples e segura (sem eval): + − × ÷ e parênteses.
 * Aceita números no jeito brasileiro: "2.290.000", "1.500,50", "1500,5" ou "1500.5".
 */

/** Um número como a pessoa digita → number. */
export function parseLocaleAmount(raw: string): number {
  const t = raw.trim();
  if (!t) return NaN;
  if (t.includes(",")) return Number(t.replace(/\./g, "").replace(",", "."));
  if (/^\d{1,3}(\.\d{3})+$/.test(t)) return Number(t.replace(/\./g, "")); // só milhar
  return Number(t);
}

type Token = { kind: "num"; value: number } | { kind: "op"; value: "+" | "-" | "*" | "/" } | { kind: "paren"; value: "(" | ")" };

function tokenize(expr: string): Token[] | null {
  const out: Token[] = [];
  const s = expr.replace(/[×xX]/g, "*").replace(/[÷:]/g, "/").replace(/[−–]/g, "-");
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (/\s/.test(c)) {
      i++;
    } else if (/[\d.,]/.test(c)) {
      const m = s.slice(i).match(/^[\d.,]+/)!;
      const n = parseLocaleAmount(m[0]);
      if (!Number.isFinite(n)) return null;
      out.push({ kind: "num", value: n });
      i += m[0].length;
    } else if (c === "+" || c === "-" || c === "*" || c === "/") {
      out.push({ kind: "op", value: c });
      i++;
    } else if (c === "(" || c === ")") {
      out.push({ kind: "paren", value: c });
      i++;
    } else {
      return null;
    }
  }
  return out;
}

/** Avalia a expressão; devolve NaN se estiver incompleta ou inválida. */
export function evaluate(expr: string): number {
  const tokens = tokenize(expr);
  if (!tokens || tokens.length === 0) return NaN;
  let pos = 0;
  const peek = () => tokens[pos];

  // expr := term (("+"|"-") term)*   term := factor (("*"|"/") factor)*   factor := ["-"|"+"] (num | "(" expr ")")
  function factor(): number {
    const t = peek();
    if (!t) return NaN;
    if (t.kind === "op" && (t.value === "-" || t.value === "+")) {
      pos++;
      const v = factor();
      return t.value === "-" ? -v : v;
    }
    if (t.kind === "num") {
      pos++;
      return t.value;
    }
    if (t.kind === "paren" && t.value === "(") {
      pos++;
      const v = sum();
      const close = peek();
      if (!close || close.kind !== "paren" || close.value !== ")") return NaN;
      pos++;
      return v;
    }
    return NaN;
  }
  function term(): number {
    let v = factor();
    for (let t = peek(); t && t.kind === "op" && (t.value === "*" || t.value === "/"); t = peek()) {
      pos++;
      const r = factor();
      v = t.value === "*" ? v * r : v / r;
    }
    return v;
  }
  function sum(): number {
    let v = term();
    for (let t = peek(); t && t.kind === "op" && (t.value === "+" || t.value === "-"); t = peek()) {
      pos++;
      const r = term();
      v = t.value === "+" ? v + r : v - r;
    }
    return v;
  }

  const result = sum();
  return pos === tokens.length && Number.isFinite(result) ? result : NaN;
}

/** A expressão tem alguma conta (não é só um número)? */
export const hasOperation = (expr: string) => /\d\s*[-+*/×xX÷:−–]\s*[\d(]/.test(expr) || /[()]/.test(expr);
