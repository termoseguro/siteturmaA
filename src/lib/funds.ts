// Vaquinhas: formatação e contas. O portal só registra; o dinheiro vai direto para quem organiza.

export type Currency = "BRL" | "PYG" | "USD";
export const CURRENCIES: { value: Currency; label: string }[] = [
  { value: "BRL", label: "Reais (R$)" },
  { value: "PYG", label: "Guaranis (₲)" },
  { value: "USD", label: "Dólares (US$)" },
];

const locales: Record<Currency, string> = { BRL: "pt-BR", PYG: "es-PY", USD: "en-US" };

export function money(value: number | null | undefined, currency: string): string {
  if (value === null || value === undefined) return "";
  const c = (["BRL", "PYG", "USD"].includes(currency) ? currency : "BRL") as Currency;
  return new Intl.NumberFormat(locales[c], {
    style: "currency",
    currency: c,
    maximumFractionDigits: c === "PYG" || Number.isInteger(value) ? 0 : 2,
  }).format(value);
}

/** "45", "45,90", "1.500,50", "150.000" (guarani) → número. */
export function parseMoney(raw: string): number | null {
  const v = raw.replace(/[^\d.,]/g, "");
  if (!v) return null;
  if (v.includes(",")) return Number(v.replace(/\./g, "").replace(",", "."));
  // Só pontos: "150.000" é milhar; "45.90" é decimal.
  if (/^\d{1,3}(\.\d{3})+$/.test(v)) return Number(v.replace(/\./g, ""));
  return Number(v);
}

export type PaymentState = "joined" | "reported" | "confirmed";

export function summarize(
  participants: { status: PaymentState; amount: number | null }[],
  expenses: { amount: number }[],
) {
  const confirmed = participants.filter((p) => p.status === "confirmed");
  const raised = confirmed.reduce((s, p) => s + (p.amount ?? 0), 0);
  const spent = expenses.reduce((s, e) => s + e.amount, 0);
  return {
    people: participants.length,
    confirmedCount: confirmed.length,
    reportedCount: participants.filter((p) => p.status === "reported").length,
    pendingCount: participants.filter((p) => p.status === "joined").length,
    raised,
    spent,
    balance: raised - spent,
  };
}

export const STATE_LABEL: Record<PaymentState, string> = {
  joined: "Falta pagar",
  reported: "Aguardando confirmação",
  confirmed: "Pago",
};

/** Frase do histórico: "Ana confirmou o pagamento de Bia". */
export function eventText(action: string, actor: string, subject: string | null): string {
  const s = subject ?? "alguém";
  switch (action) {
    case "created":
      return `${actor} abriu a vaquinha`;
    case "closed":
      return `${actor} encerrou a vaquinha`;
    case "canceled":
      return `${actor} cancelou a vaquinha`;
    case "reopened":
      return `${actor} reabriu a vaquinha`;
    case "pix_changed":
      return `${actor} trocou a chave Pix`;
    case "amount_changed":
      return `${actor} mudou o valor por pessoa`;
    case "joined":
      return actor === s ? `${s} entrou` : `${actor} incluiu ${s}`;
    case "reported":
      return actor === s ? `${s} avisou que pagou` : `${actor} marcou ${s} como “avisou que pagou”`;
    case "confirmed":
      return `${actor} confirmou o pagamento de ${s}`;
    case "unconfirmed":
      return `${actor} desfez a confirmação de ${s}`;
    case "left":
      return `${s} saiu`;
    case "removed":
      return `${actor} tirou ${s} da lista`;
    case "expense_added":
      return `${actor} lançou um gasto`;
    case "expense_changed":
      return `${actor} corrigiu um gasto`;
    case "expense_removed":
      return `${actor} apagou um gasto`;
    default:
      return `${actor}: ${action}`;
  }
}
