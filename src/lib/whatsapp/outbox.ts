import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/types/database";

/**
 * Enfileira uma resposta a quem escreveu. O bot NUNCA envia direto: tudo passa
 * pela whatsapp_outbox (mesmo formato do fan-out de avisos: payload {phone, message}).
 * Prioridade 1 e is_reply=true: fura a fila da rotina e pode sair na janela de silêncio.
 */
export async function enqueueReply(
  db: SupabaseClient<Database>,
  toId: string,
  message: string,
  source: string,
  replyTo?: string | null,
): Promise<boolean> {
  const { error } = await db.from("whatsapp_outbox").insert({
    to_id: toId,
    kind: "text",
    payload: { phone: toId, message, ...(replyTo ? { replyTo } : {}) },
    priority: 1,
    is_reply: true,
    source,
    status: "pending",
  });
  if (error) console.error("[whatsapp] não enfileirou a resposta:", error.message);
  return !error;
}
