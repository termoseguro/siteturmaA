import "server-only";

import { getActiveSemester, getSemesterByCode, listSemesters, type Semester } from "@/lib/semesters";

/**
 * Semestre em edição no painel: ?semestre=<código> (para montar o calendário de um
 * semestre antes de ativá-lo); senão o ativo; senão o mais recente.
 */
export async function resolveAdminSemester(code: string | string[] | undefined): Promise<Semester | null> {
  if (typeof code === "string") {
    const chosen = await getSemesterByCode(code);
    if (chosen) return chosen;
  }
  return (await getActiveSemester()) ?? (await listSemesters())[0] ?? null;
}

export function calendarHref(semester: Semester, path = "") {
  return semester.is_active ? `/admin/calendario${path}` : `/admin/calendario${path}?semestre=${semester.code}`;
}
