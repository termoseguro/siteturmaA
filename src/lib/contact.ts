/** Assuntos para "Falar com a representação". */
export const QUESTION_TOPICS = ["geral", "academico", "financeiro", "evento", "sugestao"] as const;
export type QuestionTopic = (typeof QUESTION_TOPICS)[number];
export const QUESTION_TOPIC_LABEL: Record<string, string> = {
  geral: "Dúvida geral",
  academico: "Aulas e provas",
  financeiro: "Financeiro",
  evento: "Eventos e formatura",
  sugestao: "Sugestão",
};

/** Categorias da ouvidoria anônima. */
export const FEEDBACK_CATEGORIES = ["geral", "aula", "estrutura", "convivencia", "representacao"] as const;
export type FeedbackCategory = (typeof FEEDBACK_CATEGORIES)[number];
export const FEEDBACK_CATEGORY_LABEL: Record<string, string> = {
  geral: "Geral",
  aula: "Aula ou professor",
  estrutura: "Estrutura da faculdade",
  convivencia: "Convivência na turma",
  representacao: "Sobre a representação",
};

export const FEEDBACK_STATUS_LABEL: Record<string, string> = {
  new: "Nova",
  triaged: "Em andamento",
  converted: "Virou demanda",
  dismissed: "Arquivada",
};
