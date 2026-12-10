import type { Enums } from "@/types/database";

export type DemandStatus = Enums<"demand_status">;

/** Caminho normal da demanda (recusado é um desvio). */
export const DEMAND_STEPS = ["enviado_coordenacao", "em_analise", "resolvido"] as const satisfies readonly DemandStatus[];
export const DEMAND_STATUSES = ["enviado_coordenacao", "em_analise", "resolvido", "recusado"] as const satisfies readonly DemandStatus[];

export const DEMAND_STATUS_LABEL: Record<DemandStatus, string> = {
  enviado_coordenacao: "Enviado à coordenação",
  em_analise: "Em análise",
  resolvido: "Resolvido",
  recusado: "Recusado",
};

export const DEMAND_STATUS_BADGE: Record<DemandStatus, "secondary" | "warning" | "success" | "danger"> = {
  enviado_coordenacao: "secondary",
  em_analise: "warning",
  resolvido: "success",
  recusado: "danger",
};

export const DEMAND_CATEGORIES = ["geral", "academico", "estrutura", "financeiro", "eventos"] as const;
export type DemandCategory = (typeof DEMAND_CATEGORIES)[number];
export const DEMAND_CATEGORY_LABEL: Record<string, string> = {
  geral: "Geral",
  academico: "Aulas e provas",
  estrutura: "Estrutura",
  financeiro: "Financeiro",
  eventos: "Eventos",
};

export const DEMAND_ORIGIN_LABEL: Record<string, string> = {
  representacao: "Representação",
  aluno: "Proposta de aluno",
  ouvidoria: "Ouvidoria",
};
