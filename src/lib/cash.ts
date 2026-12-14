import type { QuickActionTone } from "@/components/brand/quick-action";

// Caixa da turma: categorias e contas. O portal só registra; o dinheiro fica com a representação.

export const CASH_CATEGORIES = [
  { value: "contribuicao", label: "Contribuição da turma", tone: "violet" },
  { value: "vaquinha", label: "Vaquinha (troco ou repasse)", tone: "green" },
  { value: "patrocinio", label: "Patrocínio ou parceria", tone: "amber" },
  { value: "evento", label: "Evento ou festa", tone: "pink" },
  { value: "presente", label: "Presente", tone: "coral" },
  { value: "material", label: "Material", tone: "blue" },
  { value: "formatura", label: "Formatura", tone: "indigo" },
  { value: "taxa", label: "Taxa bancária", tone: "teal" },
  { value: "outro", label: "Outro", tone: "violet" },
] as const satisfies readonly { value: string; label: string; tone: QuickActionTone }[];

export type CashCategory = (typeof CASH_CATEGORIES)[number]["value"];

export function categoryOf(value: string) {
  return CASH_CATEGORIES.find((c) => c.value === value) ?? CASH_CATEGORIES[CASH_CATEGORIES.length - 1];
}

type Entry = { direction: string; amount: number; currency: string; voided_at: string | null };

/** Entradas, saídas e saldo por moeda (lançamentos anulados não contam). */
export function cashTotals(entries: Entry[]) {
  const out = new Map<string, { in: number; out: number; balance: number }>();
  for (const e of entries) {
    if (e.voided_at) continue;
    const t = out.get(e.currency) ?? { in: 0, out: 0, balance: 0 };
    if (e.direction === "in") t.in += e.amount;
    else t.out += e.amount;
    t.balance = t.in - t.out;
    out.set(e.currency, t);
  }
  if (!out.size) out.set("BRL", { in: 0, out: 0, balance: 0 });
  // Reais primeiro.
  return [...out.entries()].sort(([a], [b]) => (a === "BRL" ? -1 : b === "BRL" ? 1 : a.localeCompare(b)));
}

/** "dezembro de 2026" a partir de "2026-12-14". */
export function monthLabel(isoDate: string): string {
  const [y, m] = isoDate.split("-").map(Number);
  const s = new Date(Date.UTC(y, m - 1, 15)).toLocaleDateString("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" });
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** "14 de dez." a partir de "2026-12-14" (sem passar por fuso, que voltaria um dia). */
export function dayLabel(isoDate: string): string {
  const [y, m, d] = isoDate.slice(0, 10).split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12)).toLocaleDateString("pt-BR", { day: "numeric", month: "short", timeZone: "UTC" });
}
