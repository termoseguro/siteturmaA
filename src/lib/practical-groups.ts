import "server-only";

import { getActiveSemester } from "@/lib/semesters";
import { createServiceClient } from "@/lib/supabase/service";

export type MyPracticalGroup = {
  /** Grupos do semestre ativo (vazio enquanto a representação não criar). */
  groups: { id: string; name: string }[];
  /** Grupo escolhido pelo aluno, ou null. */
  current: { id: string; name: string } | null;
  /** Matriculado no semestre ativo (só quem está matriculado escolhe grupo). */
  enrolled: boolean;
};

/**
 * Grupo prático do aluno no semestre ativo. Leitura não sensível (nomes de grupo e o
 * vínculo do próprio aluno), por isso usa o client de serviço.
 */
export async function getMyPracticalGroup(studentId: string): Promise<MyPracticalGroup> {
  const semester = await getActiveSemester();
  if (!semester) return { groups: [], current: null, enrolled: false };
  const service = createServiceClient();
  const [{ data: groups }, { data: membership }] = await Promise.all([
    service.from("practical_groups").select("id, name").eq("semester_id", semester.id).order("sort_order"),
    service
      .from("semester_members")
      .select("practical_group_id")
      .eq("semester_id", semester.id)
      .eq("student_id", studentId)
      .maybeSingle(),
  ]);
  const list = groups ?? [];
  const current = list.find((g) => g.id === membership?.practical_group_id) ?? null;
  return { groups: list, current, enrolled: !!membership };
}

/** Os grupos já existem e o aluno ainda não escolheu o seu. */
export const needsPracticalGroup = (g: MyPracticalGroup) => g.enrolled && !g.current && g.groups.length > 0;
