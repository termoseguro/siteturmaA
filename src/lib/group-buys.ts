/** Formata preço em reais para os lotes (R$ 45 / R$ 45,90). */
export function brl(value: number | null): string | null {
  if (value === null || value === undefined) return null;
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    maximumFractionDigits: Number.isInteger(value) ? 0 : 2,
  }).format(value);
}

const deadlineFmt = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Asuncion", day: "numeric", month: "short" });

export function deadlineLabel(iso: string | null, now = new Date()): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (d <= now) return "Prazo encerrado";
  const days = Math.ceil((d.getTime() - now.getTime()) / 86_400_000);
  if (days <= 1) return "Último dia";
  return `Até ${deadlineFmt.format(d).replace(".", "")} (${days} dias)`;
}

/** "2026-12-20T02:59:00Z" → "2026-12-19" no fuso da fronteira (para o campo de data). */
export function deadlineInput(iso: string | null): string {
  if (!iso) return "";
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Asuncion" }).format(new Date(iso));
}
