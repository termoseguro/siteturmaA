import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";
import type { Tables } from "@/types/database";

export type Profile = Tables<"profiles">;

/** Perfil do usuário logado (ou null). Uma consulta por requisição. */
export const getCurrentProfile = cache(async (): Promise<Profile | null> => {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) return null;

  const { data } = await supabase.from("profiles").select("*").eq("id", userId).maybeSingle();
  return data;
});

export function isStaff(profile: Profile | null): boolean {
  return profile?.status === "approved" && (profile.role === "delegate" || profile.role === "admin");
}

/** Exige aluno logado e com cadastro aprovado. */
export async function requireStudent(): Promise<Profile> {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  // Professor tem área própria e não vê as páginas dos alunos.
  if (profile.role === "teacher") redirect("/professor");
  if (!profile.consent_at || !profile.full_name) redirect("/cadastro");
  if (profile.status !== "approved") redirect("/aguardando");
  return profile;
}

/** Exige delegado ou admin. */
export async function requireStaff(): Promise<Profile> {
  const profile = await requireStudent();
  if (!isStaff(profile)) redirect("/");
  return profile;
}

export function isTeacher(profile: Profile | null): boolean {
  return profile?.status === "approved" && profile.role === "teacher";
}

/** Exige professor aprovado. Quem ainda não é cai na página inicial da área (/professor). */
export async function requireTeacher(): Promise<Profile> {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login?next=/professor");
  if (!isTeacher(profile)) redirect("/professor");
  return profile;
}
