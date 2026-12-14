import { queueTeacherNotes } from "@/lib/announcements/fanout";
import { createServiceClient } from "@/lib/supabase/service";
import { runAutomations } from "@/lib/whatsapp/automations";
import { isBotEnabled } from "@/lib/whatsapp/config";
import { drainOutbox } from "@/lib/whatsapp/sender";
import { zapiConfig } from "@/lib/whatsapp/zapi";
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
    // Recados novos de professores entram na fila antes de drenar (só com o robô ligado,
    // para não acumular mensagens velhas enquanto ele está desligado).
    const db = createServiceClient();
    if (zapiConfig() && (await isBotEnabled(db))) {
      await queueTeacherNotes(db).catch((e) => console.error("[cron/whatsapp-outbox] recados:", e instanceof Error ? e.message : e));
      // Disparos automáticos (resumo da semana, véspera de prova, agenda atualizada...).
      await runAutomations(db).catch((e) => console.error("[cron/whatsapp-outbox] disparos:", e instanceof Error ? e.message : e));
    }
    const result = await drainOutbox({ budgetMs: BUDGET_MS, maxMessages: MAX_MESSAGES_PER_RUN });
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("[cron/whatsapp-outbox] erro:", e instanceof Error ? e.message : e);
    return Response.json({ error: "Falha ao drenar a fila." }, { status: 500 });
  }
}

export const GET = handle;
export const POST = handle;
