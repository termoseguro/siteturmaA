/** Formatação das cotações (roda no servidor e no navegador). */

const brl2 = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const int = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 });

/** "R$ 5,80" */
export const formatBRL = (n: number) => `R$ ${brl2.format(n)}`;
/** "₲ 6.290" */
export const formatPYG = (n: number) => `₲ ${int.format(n)}`;
/** "ARS 1.760" */
export const formatARS = (n: number) => `ARS ${int.format(n)}`;
/** "US$ 12,50" */
export const formatUSD = (n: number) => `US$ ${brl2.format(n)}`;

/** "2026-12-13T15:45:10" (hora local da fonte) → "13/12, 15:45". */
export function formatSourceStamp(s: string | null): string | null {
  if (!s) return null;
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  return m ? `${m[3]}/${m[2]}, ${m[4]}:${m[5]}` : s;
}
