import type { Enums } from "@/types/database";

/** Tratamentos aceitos (mesma lista do check da tabela teachers). */
export const TEACHER_TITLES = ["Prof.", "Profa.", "Prof. Dr.", "Profa. Dra."] as const;
export type TeacherTitle = (typeof TEACHER_TITLES)[number];

/** Tipos de data que o professor pode marcar (feriado é só da representação). */
export const TEACHER_EVENT_KINDS = ["prova", "entrega", "aula_extra", "outro"] as const satisfies readonly Enums<"event_kind">[];

/** Limite de recados por dia por professor (evita enxurrada no grupo do WhatsApp). */
export const TEACHER_NOTES_PER_DAY = 5;

/** "Profa. Ana" (usa o nome curto quando houver). */
export function teacherName(t: { title?: string | null; display_name?: string | null; full_name: string }): string {
  const name = t.display_name?.trim() || t.full_name.trim();
  return t.title ? `${t.title} ${name}` : name;
}
