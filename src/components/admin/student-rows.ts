import "server-only";

import { cityName } from "@/components/forms/city-select";
import { cityLabel } from "@/lib/cities";
import { formatDate } from "@/lib/dates";
import { formatPhone, whatsappLink } from "@/lib/phone";
import { signedAvatarUrls } from "@/lib/storage";
import type { Database } from "@/types/database";

/**
 * Linha de aluno já pronta para o cliente (só o painel do delegado vê).
 * Formatação de telefone fica no servidor: a lib de telefone é pesada para o navegador.
 */
export type StudentRow = {
  id: string;
  name: string;
  nickname: string | null;
  initials: string;
  roleLabel: string | null;
  status: Database["public"]["Enums"]["profile_status"];
  avatarUrl: string | null;
  email: string | null;
  phoneLabel: string | null;
  whatsappUrl: string | null;
  cityLabel: string | null;
  carpool: boolean;
  createdLabel: string;
  groupId: string | null;
};

type RawStudent = {
  id: string;
  full_name: string;
  display_name: string | null;
  avatar_path: string | null;
  status: StudentRow["status"];
  role: Database["public"]["Enums"]["user_role"];
  created_at: string;
  city: string | null;
  carpool: boolean;
  student_private?:
    | { phone_e164: string | null; email: string | null }
    | { phone_e164: string | null; email: string | null }[]
    | null;
  semester_members: { semester_id: string; practical_group_id: string | null }[];
};

export const STUDENT_ROW_SELECT =
  "id, full_name, display_name, avatar_path, status, role, created_at, city, carpool, student_private(phone_e164, email), semester_members(semester_id, practical_group_id)" as const;

/** Mesma linha, sem contato (para listas que não mostram telefone/e-mail). */
export const STUDENT_ROW_SELECT_NO_CONTACT =
  "id, full_name, display_name, avatar_path, status, role, created_at, city, carpool, semester_members(semester_id, practical_group_id)" as const;

export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0] ?? "";
  const last = parts.length > 1 ? parts[parts.length - 1][0] : "";
  return (first + last).toUpperCase() || "?";
}

export async function toStudentRows(students: RawStudent[], semesterId: string | null): Promise<StudentRow[]> {
  const urls = await signedAvatarUrls(students.map((s) => s.avatar_path));
  return students.map((s) => {
    const priv = Array.isArray(s.student_private) ? s.student_private[0] : s.student_private;
    const membership = semesterId ? s.semester_members.find((m) => m.semester_id === semesterId) : undefined;
    const phone = priv?.phone_e164 ?? null;
    return {
      id: s.id,
      name: s.full_name,
      nickname: s.display_name && s.display_name !== s.full_name ? s.display_name : null,
      initials: initialsOf(s.full_name),
      roleLabel: s.role === "delegate" ? "Delegado" : s.role === "admin" ? "Admin" : null,
      status: s.status,
      avatarUrl: s.avatar_path ? (urls[s.avatar_path] ?? null) : null,
      email: priv?.email ?? null,
      phoneLabel: phone ? formatPhone(phone) : null,
      whatsappUrl: phone ? whatsappLink(phone) : null,
      cityLabel: s.city ? cityName(cityLabel(s.city)) || null : null,
      carpool: s.carpool,
      createdLabel: formatDate(s.created_at),
      groupId: membership?.practical_group_id ?? null,
    };
  });
}
