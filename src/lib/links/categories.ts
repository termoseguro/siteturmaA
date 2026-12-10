import type { Enums } from "@/types/database";

export type LinkCategory = Enums<"link_category">;

/** Ordem de exibição na página de Utilidades. */
export const LINK_CATEGORIES = [
  "secretaria",
  "atestado",
  "financeiro",
  "materiais",
  "mapa_salas",
  "outro",
] as const satisfies readonly LinkCategory[];

export const LINK_CATEGORY_LABEL: Record<LinkCategory, string> = {
  secretaria: "Secretaria",
  atestado: "Atestado e faltas",
  financeiro: "Financeiro",
  materiais: "Materiais",
  mapa_salas: "Mapa de salas",
  outro: "Outros",
};

export const LINK_CATEGORY_HINT: Record<LinkCategory, string> = {
  secretaria: "Requerimentos, declarações e contatos",
  atestado: "Como justificar uma falta",
  financeiro: "Mensalidade, boletos e bolsas",
  materiais: "Drive, apostilas e bibliografia",
  mapa_salas: "Onde fica cada sala e laboratório",
  outro: "Tudo o que não coube acima",
};
