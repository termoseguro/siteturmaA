import { drainOutbox } from "@/lib/whatsapp/sender";
import { isCronAuthorized } from "@/lib/whatsapp/secret";

/**
 * Drena a fila de saída do WhatsApp. Chamado a cada minuto pelo pg_cron + pg_net
 * do Supabase (ver supabase/cron/whatsapp-outbox.sql) com
 * "Authorization: Bearer <CRON_SECRET>".
 *
 * Cada chamada manda poucas mensagens (intervalo aleatório entre elas) e para
 * bem antes do maxDuration. Sem as envs da Z-API, responde e não envia nada.
 */
export const maxDuration = 60;

/** Orçamento desta execução: folga de ~15 s para o maxDuration. */
const BUDGET_MS = 45_000;
const MAX_MESSAGES_PER_RUN = 5;

async function handle(request: Request) {
  if (!isCronAuthorized(request)) {
    return Response.json({ error: "Não autorizado." }, { status: 401 });
  }
  try {
    const result = await drainOutbox({ budgetMs: BUDGET_MS, maxMessages: MAX_MESSAGES_PER_RUN });
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("[cron/whatsapp-outbox] erro:", e instanceof Error ? e.message : e);
    return Response.json({ error: "Falha ao drenar a fila." }, { status: 500 });
  }
}

export const GET = handle;
export const POST = handle;
