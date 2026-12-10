import "server-only";

import type { WhatsAppGroupOption } from "@/components/announcements/announcement-form";
import { createClient } from "@/lib/supabase/server";

/** Grupos práticos e grupos de WhatsApp do semestre, para o formulário de aviso. */
export async function loadEditorData(semesterId: string) {
  const supabase = await createClient();
  const [{ data: groups }, { data: waGroups }] = await Promise.all([
    supabase.from("practical_groups").select("id, name").eq("semester_id", semesterId).order("sort_order"),
    supabase
      .from("whatsapp_groups")
      .select("name, kind, practical_group_id")
      .eq("semester_id", semesterId)
      .eq("is_active", true)
      .order("name"),
  ]);
  return {
    groups: groups ?? [],
    whatsappGroups: (waGroups ?? []) as WhatsAppGroupOption[],
  };
}
