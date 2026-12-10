import "server-only";

import type { Semester } from "@/lib/semesters";

export { resolveAdminSemester } from "../calendario/semester";

/** Link dentro de Matérias e horários, levando o ?semestre= quando não é o ativo. */
export function materiasHref(semester: Semester, path = "") {
  return semester.is_active ? `/admin/materias${path}` : `/admin/materias${path}?semestre=${semester.code}`;
}
