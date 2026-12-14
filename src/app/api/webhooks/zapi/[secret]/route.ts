import { after } from "next/server";

import { createServiceClient } from "@/lib/supabase/service";
import { handleIncoming } from "@/lib/whatsapp/bot";
import { safeEqual } from "@/lib/whatsapp/secret";
import { drainOutbox } from "@/lib/whatsapp/sender";
import { receivedCallbackSchema } from "@/lib/whatsapp/webhook-schema";

/**
 * Webhook "Ao receber" da Z-API: https://SEU-DOMINIO/api/webhooks/zapi/<ZAPI_WEBHOOK_SECRET>
 *
 * O segredo vai no caminho (a Z-API não assina o webhook) e é comparado em tempo
 * constante. Segredo errado ou não configurado → 404, sem dizer o motivo.
 * As respostas do bot entram na whatsapp_outbox; depois de responder 200, um
 * "empurrão" tenta drenar só as respostas (mesmos limites do cron).
 */
export const maxDuration = 60; // IA (até ~18 s) + empurrão da fila (até 22 s)

const MAX_BODY_BYTES = 256 * 1024;

export async function POST(request: Request, ctx: RouteContext<"/api/webhooks/zapi/[secret]">) {
  const { secret } = await ctx.params;
  if (!safeEqual(secret, process.env.ZAPI_WEBHOOK_SECRET)) {
    return new Response("Not found", { status: 404 });
  }

  const raw = await request.text();
  if (raw.length > MAX_BODY_BYTES) return Response.json({ ok: false, error: "payload grande demais" }, { status: 413 });

  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return Response.json({ ok: false, error: "JSON inválido" }, { status: 400 });
  }

  const parsed = receivedCallbackSchema.safeParse(json);
  // Outros eventos (status de entrega, conexão...) chegam aqui se configurados: 200 para não haver reenvio.
  if (!parsed.success) return Response.json({ ok: true, outcome: "ignored:unrecognized" });

  try {
    const outcome = await handleIncoming(createServiceClient(), parsed.data);
    if (outcome === "replied") {
      after(async () => {
        try {
          await drainOutbox({ budgetMs: 22_000, maxMessages: 2, onlyReplies: true });
        } catch (e) {
          console.error("[webhook/zapi] falha ao drenar respostas:", e instanceof Error ? e.message : e);
        }
      });
    }
    return Response.json({ ok: true, outcome });
  } catch (e) {
    // 500 deixa a Z-API tentar de novo; bot_messages.zapi_message_id evita resposta duplicada.
    console.error("[webhook/zapi] erro:", e instanceof Error ? e.message : e);
    return Response.json({ ok: false }, { status: 500 });
  }
}

/** GET com o segredo certo só confirma que a URL está certa (útil ao configurar). */
export async function GET(_request: Request, ctx: RouteContext<"/api/webhooks/zapi/[secret]">) {
  const { secret } = await ctx.params;
  if (!safeEqual(secret, process.env.ZAPI_WEBHOOK_SECRET)) return new Response("Not found", { status: 404 });
  return Response.json({ ok: true, message: "Webhook do bot pronto para receber eventos da Z-API." });
}
