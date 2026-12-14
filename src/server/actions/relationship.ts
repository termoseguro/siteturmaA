"use server";

import { revalidatePath } from "next/cache";

import { requireStudent } from "@/lib/auth/guards";
import type { ActionState } from "@/lib/forms";
import { isRelationshipStatus, RELATIONSHIP_VISIBILITIES, type RelationshipVisibility } from "@/lib/relationship";
import { createClient } from "@/lib/supabase/server";

/**
 * Grava (ou apaga, com status vazio) o estado civil da pessoa logada.
 * Usado pelo Editar perfil e pelas preferências do Crush. RLS: só a própria linha.
 */
export async function saveRelationship(status: string, visibility: string): Promise<ActionState> {
  const profile = await requireStudent();
  const supabase = await createClient();
  if (!status) {
    const { error } = await supabase.from("relationship_status").delete().eq("student_id", profile.id);
    if (error) return { message: "Não foi possível salvar. Confira sua internet e tente de novo." };
  } else {
    if (!isRelationshipStatus(status)) return { message: "Escolha uma opção da lista." };
    const vis: RelationshipVisibility = (RELATIONSHIP_VISIBILITIES as readonly string[]).includes(visibility)
      ? (visibility as RelationshipVisibility)
      : "crush";
    const { error } = await supabase
      .from("relationship_status")
      .upsert({ student_id: profile.id, status, visibility: vis }, { onConflict: "student_id" });
    if (error) return { message: "Não foi possível salvar. Confira sua internet e tente de novo." };
  }
  revalidatePath("/", "layout");
  return { ok: true, message: "Salvo." };
}
