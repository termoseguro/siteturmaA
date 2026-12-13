"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import type { ActionState } from "@/lib/forms";
import { isDefaultHomeLayout, normalizeHomeLayout } from "@/lib/home-layout";
import { createClient } from "@/lib/supabase/server";

/**
 * Salva como o aluno quer a própria home (ordem/visibilidade dos blocos e atalhos).
 * Usa o client do usuário: a RLS "profiles: self update" garante que só muda o próprio perfil.
 * `reset=1` volta ao padrão (salva nulo).
 */
export async function saveHomeLayout(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/login");

  let layout = null;
  if (formData.get("reset") !== "1") {
    let raw: unknown = null;
    try {
      raw = JSON.parse(String(formData.get("layout") ?? "null"));
    } catch {
      return { message: "Não deu para ler suas escolhas. Recarregue a página e tente de novo." };
    }
    const normalized = normalizeHomeLayout(raw);
    layout = isDefaultHomeLayout(normalized) ? null : normalized;
  }

  const { error } = await supabase.from("profiles").update({ home_layout: layout }).eq("id", auth.user.id);
  if (error) return { message: "Não foi possível salvar. Tente de novo em instantes." };

  revalidatePath("/", "layout");
  redirect("/");
}
