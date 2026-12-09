import "server-only";
import { cache } from "react";

import { createServiceClient } from "@/lib/supabase/service";
import type { Tables } from "@/types/database";

export type Semester = Tables<"semesters">;

const CODE_PATTERN = /^[0-9]{1,2}[a-z]$/;

/** Código de semestre válido na URL (/1a, /2a, ...). */
export function isSemesterCode(value: string): boolean {
  return CODE_PATTERN.test(value);
}

/**
 * Semestres não são dados sensíveis, então a leitura usa o cliente de serviço.
 * Isso permite redirecionar "/" antes do login e montar o seletor de semestre.
 * `cache` evita repetir a consulta dentro da mesma requisição.
 */
export const listSemesters = cache(async (): Promise<Semester[]> => {
  const { data, error } = await createServiceClient()
    .from("semesters")
    .select("*")
    .order("starts_on", { ascending: false });
  if (error) throw new Error(`Falha ao carregar semestres: ${error.message}`);
  return data;
});

export const getActiveSemester = cache(async (): Promise<Semester | null> => {
  const semesters = await listSemesters();
  return semesters.find((s) => s.is_active) ?? null;
});

export const getSemesterByCode = cache(async (code: string): Promise<Semester | null> => {
  if (!isSemesterCode(code)) return null;
  const semesters = await listSemesters();
  return semesters.find((s) => s.code === code) ?? null;
});
