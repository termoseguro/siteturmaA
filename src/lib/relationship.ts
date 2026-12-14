// Estado civil (status de relacionamento). Campo opcional do perfil, guardado em
// `relationship_status` (fora de `profiles`) para a pessoa escolher quem vê:
// toda a turma ou só quem entrou no Crush. Nunca vai para o WhatsApp nem para a IA.

export const RELATIONSHIP_STATUSES = ["solteiro", "ficando", "enrolado", "complicado", "namorando", "noivo", "casado"] as const;
export type RelationshipStatus = (typeof RELATIONSHIP_STATUSES)[number];

export const RELATIONSHIP_LABEL: Record<RelationshipStatus, string> = {
  solteiro: "Solteiro(a)",
  ficando: "Ficando",
  enrolado: "Enrolado(a)",
  complicado: "É complicado",
  namorando: "Namorando",
  noivo: "Noivo(a)",
  casado: "Casado(a)",
};

/** Quem está comprometido sai do filtro "Só quem está livre" do Crush. */
export const COMMITTED: ReadonlySet<RelationshipStatus> = new Set(["namorando", "noivo", "casado"]);

export const RELATIONSHIP_VISIBILITIES = ["crush", "turma"] as const;
export type RelationshipVisibility = (typeof RELATIONSHIP_VISIBILITIES)[number];

export const VISIBILITY_LABEL: Record<RelationshipVisibility, string> = {
  crush: "Só no Crush",
  turma: "Toda a turma",
};

export function isRelationshipStatus(v: unknown): v is RelationshipStatus {
  return typeof v === "string" && (RELATIONSHIP_STATUSES as readonly string[]).includes(v);
}

export function relationshipLabel(v: string | null | undefined): string | null {
  return isRelationshipStatus(v) ? RELATIONSHIP_LABEL[v] : null;
}
