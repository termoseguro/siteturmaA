import "server-only";

import { createServiceClient } from "@/lib/supabase/service";
import type { Json } from "@/types/database";

/** Registra ações do delegado/admin. Falha no log nunca derruba a ação principal. */
export async function audit(actorId: string, action: string, entity: string, entityId?: string, data?: Json) {
  const { error } = await createServiceClient()
    .from("audit_log")
    .insert({ actor_id: actorId, action, entity, entity_id: entityId ?? null, data: data ?? {} });
  if (error) console.error("[audit] falha ao registrar", action, error.message);
}
