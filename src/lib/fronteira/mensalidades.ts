/**
 * Tabela oficial de mensalidades da UCP (Medicina, Ciudad del Este) para quem
 * entrou em 2026.1, publicada em 11/09/2025. Fonte: imagem "Mensalidades" na pasta
 * "TEMAS IMPORTANTES" do Drive da turma. Os valores são fixos em guaranis; o real é
 * calculado na hora com o câmbio do dia. Quando sair a tabela nova, atualize aqui.
 */

export const MENSALIDADES_FONTE = {
  titulo: "Mensalidade 2026",
  publicadaEm: "11 de setembro de 2025",
  publico: "Para quem ingressou em 2026.1",
  /** Câmbio que a própria tabela usou para os valores em R$. */
  cotacaoTabela: 1186,
  driveUrl: "https://drive.google.com/file/d/1lQdb1OSpZCa9QMRBVQua-00L_f_Vhsym/view",
} as const;

export type Mensalidade = { semestre: number; valor: number; comDesconto: number | null };

export const MENSALIDADES: Mensalidade[] = [
  { semestre: 1, valor: 2_190_000, comDesconto: 1_970_000 },
  { semestre: 2, valor: 2_290_000, comDesconto: 2_070_000 },
  { semestre: 3, valor: 2_490_000, comDesconto: 2_270_000 },
  { semestre: 4, valor: 2_590_000, comDesconto: 2_350_000 },
  { semestre: 5, valor: 2_850_000, comDesconto: 2_600_000 },
  { semestre: 6, valor: 2_990_000, comDesconto: 2_700_000 },
  { semestre: 7, valor: 3_290_000, comDesconto: 2_990_000 },
  { semestre: 8, valor: 3_490_000, comDesconto: 3_190_000 },
  { semestre: 9, valor: 3_890_000, comDesconto: 3_500_000 },
  { semestre: 10, valor: 3_990_000, comDesconto: 3_600_000 },
  { semestre: 11, valor: 4_290_000, comDesconto: null },
  { semestre: 12, valor: 4_290_000, comDesconto: null },
];

/** "2a" → 2 (o número do semestre da turma). */
export function semesterNumber(code: string): number | null {
  const n = Number.parseInt(code, 10);
  return Number.isFinite(n) && n >= 1 && n <= 12 ? n : null;
}
