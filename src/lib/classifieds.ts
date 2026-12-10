import type { Enums } from "@/types/database";

export type ClassifiedCategory = Enums<"classified_category">;
export type ClassifiedStatus = Enums<"classified_status">;
export type Currency = "BRL" | "PYG" | "USD";

export const CLASSIFIED_CATEGORIES = [
  "venda",
  "procura",
  "servico",
  "moradia",
  "carona",
  "achados",
  "outro",
] as const satisfies readonly ClassifiedCategory[];

export const CLASSIFIED_CATEGORY_LABEL: Record<ClassifiedCategory, string> = {
  venda: "Vendo",
  procura: "Procuro",
  servico: "Serviços",
  moradia: "Moradia",
  carona: "Carona",
  achados: "Achados e perdidos",
  outro: "Outros",
};

export const CLASSIFIED_CATEGORY_HINT: Record<ClassifiedCategory, string> = {
  venda: "Livros, jaleco, material, eletrônicos",
  procura: "O que você está precisando",
  servico: "Aulas, monitoria, conserto, estética",
  moradia: "Quarto, divisão de aluguel, república",
  carona: "Ida e volta pela ponte",
  achados: "Perdeu ou achou algo na faculdade",
  outro: "Tudo o que não coube acima",
};

/** Categorias em que preço faz sentido. */
export const CATEGORIES_WITH_PRICE: readonly ClassifiedCategory[] = ["venda", "servico", "moradia", "procura", "outro"];

export const CURRENCIES = ["BRL", "PYG", "USD"] as const satisfies readonly Currency[];
export const CURRENCY_LABEL: Record<Currency, string> = { BRL: "R$ (real)", PYG: "₲ (guarani)", USD: "US$ (dólar)" };

export const MAX_ACTIVE_CLASSIFIEDS = 3;

/** "R$ 50", "₲ 150.000", "US$ 20,50". */
export function formatPrice(price: number | null, currency: string | null): string | null {
  if (price === null || price === undefined) return null;
  if (price === 0) return "Grátis";
  const code = (CURRENCIES as readonly string[]).includes(currency ?? "") ? (currency as Currency) : "BRL";
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: code,
    maximumFractionDigits: code === "PYG" || Number.isInteger(price) ? 0 : 2,
  }).format(price);
}

/** Dias até o anúncio vencer (0 = vence hoje). */
export function daysLeft(expiresAt: string, now = new Date()): number {
  return Math.max(0, Math.ceil((new Date(expiresAt).getTime() - now.getTime()) / 86_400_000));
}
