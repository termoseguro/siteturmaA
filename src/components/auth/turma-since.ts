import "server-only";

import { listSemesters } from "@/lib/semesters";

/** Usado se ainda não houver semestre cadastrado (ou o banco falhar). */
const FALLBACK_SINCE = "2026.2";

/**
 * "desde 2026.2": ano e metade do ano do primeiro semestre da turma.
 * Semestres não são dados sensíveis (mesma leitura usada antes do login).
 */
export async function turmaSince(): Promise<string> {
  try {
    const semesters = await listSemesters();
    const first = semesters.at(-1);
    if (!first) return FALLBACK_SINCE;
    const [year, month] = first.starts_on.split("-").map(Number);
    return `${year}.${month >= 7 ? 2 : 1}`;
  } catch {
    return FALLBACK_SINCE;
  }
}
