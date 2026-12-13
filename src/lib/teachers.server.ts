import "server-only";

import { getActiveSemester } from "@/lib/semesters";
import { createClient } from "@/lib/supabase/server";

/** Matérias do semestre ativo que o professor logado dá (para os formulários). */
export async function getMyActiveSubjects(teacherId: string): Promise<{ id: string; name: string }[]> {
  const semester = await getActiveSemester();
  if (!semester) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("teacher_subjects")
    .select("subjects!inner(id, name, semester_id)")
    .eq("teacher_id", teacherId)
    .eq("subjects.semester_id", semester.id);
  return (data ?? [])
    .map((r) => r.subjects)
    .filter(Boolean)
    .map((s) => ({ id: s.id, name: s.name }))
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
}
