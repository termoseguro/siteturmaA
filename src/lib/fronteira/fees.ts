/** Valores da faculdade (mensalidade, provas...) usados como atalhos no conversor. */

export const FEE_CURRENCIES = ["PYG", "BRL", "USD"] as const;
export type FeeCurrency = (typeof FEE_CURRENCIES)[number];

export const FEE_CURRENCY_LABEL: Record<FeeCurrency, string> = {
  PYG: "Guarani (₲)",
  BRL: "Real (R$)",
  USD: "Dólar (US$)",
};

export type FeePreset = {
  id: string;
  label: string;
  amount: number;
  currency: FeeCurrency;
  note: string | null;
};

/** O banco devolve numeric como number ou string, conforme o driver. */
export function toFeePreset(row: { id: string; label: string; amount: number | string; currency: string; note: string | null }): FeePreset {
  return {
    id: row.id,
    label: row.label,
    amount: Number(row.amount),
    currency: (FEE_CURRENCIES as readonly string[]).includes(row.currency) ? (row.currency as FeeCurrency) : "PYG",
    note: row.note,
  };
}
