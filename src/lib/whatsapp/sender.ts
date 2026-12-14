import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { createServiceClient } from "@/lib/supabase/service";
import type { Database, Tables } from "@/types/database";
import { BOT_TIMEZONE, isBotEnabled, sendLimits, staffNumbers } from "./config";
import {
  MAX_ATTEMPTS,
  backoffSeconds,
  clip,
  isGroupId,
  isQuietHour,
  maskPhone,
  randomDelaySeconds,
  typingSeconds,
} from "./rules";
import { ZapiError, getZapiStatus, sendZapiText, zapiConfig } from "./zapi";

type Db = SupabaseClient<Database>;
type OutboxRow = Tables<"whatsapp_outbox">;

/** Resposta a quem escreveu que ficou presa na fila mais que isso não sai mais (ficaria sem contexto). */
const REPLY_TTL_MINUTES = 30;
/** Reserva de cada mensagem: maior que o tempo de envio, menor que o intervalo do cron. */
const LEASE_SECONDS = 90;
/** Tempo máximo de uma chamada de envio à Z-API (inclui o "digitando"). */
const SEND_TIMEOUT_MS = 20_000;

export type DrainOptions = {
  /** Tempo total que esta execução pode gastar (ms), abaixo do maxDuration da rota. */
  budgetMs: number;
  /** Máximo de mensagens nesta execução. */
  maxMessages: number;
  /** Só respostas (o webhook usa para responder rápido sem drenar a rotina). */
  onlyReplies?: boolean;
};

export type DrainResult = {
  ran: boolean;
  /** Por que não rodou ou parou cedo. */
  reason?:
    | "zapi_not_configured"
    | "bot_disabled"
    | "not_connected"
    | "status_unavailable"
    | "migration_missing"
    | "claim_failed";
  quiet: boolean;
  sent: number;
  retried: number;
  failed: number;
  skipped: number;
  expiredReplies: number;
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Drena a whatsapp_outbox respeitando a seção 6 do plano:
 * kill switch, janela de silêncio (só respostas passam), tetos por hora/dia,
 * intervalo aleatório entre mensagens, "digitando...", retry com backoff e
 * no máximo MAX_ATTEMPTS tentativas. Pega uma mensagem por vez pela função
 * claim_whatsapp_outbox (trava contra execução concorrente).
 */
export async function drainOutbox(opts: DrainOptions): Promise<DrainResult> {
  const startedAt = Date.now();
  const elapsed = () => Date.now() - startedAt;
  const result: DrainResult = { ran: false, quiet: false, sent: 0, retried: 0, failed: 0, skipped: 0, expiredReplies: 0 };

  const cfg = zapiConfig();
  if (!cfg) return { ...result, reason: "zapi_not_configured" };

  const db = createServiceClient();
  if (!(await isBotEnabled(db))) return { ...result, reason: "bot_disabled" };

  const limits = sendLimits();
  result.quiet = isQuietHour(new Date(), BOT_TIMEZONE, limits.quiet);
  const onlyReplies = Boolean(opts.onlyReplies) || result.quiet;

  result.expiredReplies = await expireStaleReplies(db);

  try {
    const status = await getZapiStatus(cfg);
    if (!status.connected) return { ...result, reason: "not_connected" };
  } catch {
    return { ...result, reason: "status_unavailable" };
  }

  result.ran = true;
  const allowedDms = staffNumbers();

  for (let i = 0; i < opts.maxMessages; i++) {
    if (i > 0) {
      // Intervalo aleatório entre mensagens (anti-banimento). Só espera se há o que mandar e tempo para isso.
      if (!(await hasEligible(db, onlyReplies))) break;
      const delayMs = randomDelaySeconds(limits.minDelay, limits.maxDelay) * 1000;
      if (elapsed() + delayMs + SEND_TIMEOUT_MS > opts.budgetMs) break;
      await sleep(delayMs);
    } else if (elapsed() + SEND_TIMEOUT_MS > opts.budgetMs) {
      break;
    }

    const { data, error } = await db.rpc("claim_whatsapp_outbox", {
      p_max_per_hour: limits.maxPerHour,
      p_max_per_day: limits.maxPerDay,
      p_only_replies: onlyReplies,
      p_min_gap_seconds: limits.minDelay,
      p_lease_seconds: LEASE_SECONDS,
    });
    if (error) {
      const missing = error.code === "PGRST202" || error.code === "42883" || error.code === "42703";
      console.error("[whatsapp-outbox] claim falhou:", error.code, error.message);
      result.reason = missing ? "migration_missing" : "claim_failed";
      break;
    }
    const row = data?.[0];
    if (!row) break;

    const outcome = await deliver(db, cfg, row, allowedDms);
    result[outcome]++;
  }

  return result;
}

type Outcome = "sent" | "retried" | "failed" | "skipped";

async function deliver(
  db: Db,
  cfg: NonNullable<ReturnType<typeof zapiConfig>>,
  row: OutboxRow,
  allowedDms: Set<string>,
): Promise<Outcome> {
  const payload = (row.payload ?? {}) as { phone?: unknown; message?: unknown; replyTo?: unknown };
  const phone = typeof payload.phone === "string" && payload.phone ? payload.phone : row.to_id;
  const message = typeof payload.message === "string" ? payload.message : "";

  // Regra de ouro: privado só para quem escreveu (resposta) ou para delegado/admins.
  const isDm = !isGroupId(phone);
  if (isDm && !row.is_reply && !allowedDms.has(phone.replace(/\D/g, ""))) {
    await finish(db, row, { status: "skipped", last_error: "Bloqueada: mensagem no privado sem a pessoa ter escrito antes." });
    return "skipped";
  }
  if (row.kind !== "text" || !message.trim()) {
    await finish(db, row, { status: "failed", last_error: `Tipo "${row.kind}" ainda não suportado ou mensagem vazia.` });
    return "failed";
  }
  if (row.attempts > MAX_ATTEMPTS) {
    await finish(db, row, { status: "failed", last_error: row.last_error ?? "Excedeu o número de tentativas." });
    return "failed";
  }

  try {
    const replyToMessageId = typeof payload.replyTo === "string" && payload.replyTo ? payload.replyTo : undefined;
    const sent = await sendZapiText(cfg, { phone, message, delayTyping: typingSeconds(message), replyToMessageId }, SEND_TIMEOUT_MS);
    await finish(db, row, { status: "sent", sent_at: new Date().toISOString(), zapi_message_id: sent.messageId, last_error: null });
    return "sent";
  } catch (e) {
    const err = e instanceof ZapiError ? e : new ZapiError("Erro inesperado no envio.", null, true);
    const lastError = clip(err.message, 300);
    // A mensagem de erro da Z-API pode citar o número: mascara qualquer sequência longa de dígitos no log.
    const logError = lastError.replace(/\d{8,}/g, (d) => maskPhone(d));
    console.error(`[whatsapp-outbox] falha para ${maskPhone(phone)} (tentativa ${row.attempts}):`, logError);
    if (err.retryable && row.attempts < MAX_ATTEMPTS) {
      const notBefore = new Date(Date.now() + backoffSeconds(row.attempts) * 1000).toISOString();
      await finish(db, row, { status: "pending", not_before: notBefore, last_error: lastError });
      return "retried";
    }
    await finish(db, row, { status: "failed", last_error: lastError });
    return "failed";
  }
}

type Finish = {
  status: OutboxRow["status"];
  last_error: string | null;
  sent_at?: string;
  zapi_message_id?: string;
  not_before?: string;
};

/** Grava o resultado na fila e, se for um aviso, na announcement_deliveries. */
async function finish(db: Db, row: OutboxRow, f: Finish) {
  const { error } = await db
    .from("whatsapp_outbox")
    .update({ ...f, locked_until: null })
    .eq("id", row.id);
  if (error) console.error("[whatsapp-outbox] não gravou o resultado:", row.id, error.message);
  await syncAnnouncementDelivery(db, row, f);
}

const ANNOUNCEMENT_SOURCE = /^announcement:([0-9a-f-]{36})$/i;

/** Mantém announcement_deliveries em dia quando a mensagem veio do fan-out de avisos. */
export async function syncAnnouncementDelivery(
  db: Db,
  row: Pick<OutboxRow, "source" | "to_id" | "attempts">,
  f: { status: OutboxRow["status"]; last_error?: string | null; sent_at?: string; zapi_message_id?: string },
) {
  const m = row.source?.match(ANNOUNCEMENT_SOURCE);
  if (!m) return;
  const { error } = await db
    .from("announcement_deliveries")
    .update({
      status: f.status,
      attempts: Math.min(row.attempts, 32_000),
      last_error: f.last_error ?? null,
      ...(f.sent_at ? { sent_at: f.sent_at } : {}),
      ...(f.zapi_message_id ? { provider_message_id: f.zapi_message_id } : {}),
    })
    .eq("announcement_id", m[1])
    .eq("channel", "whatsapp")
    .eq("target", row.to_id);
  if (error) console.error("[whatsapp-outbox] não atualizou a entrega do aviso:", m[1], error.message);
}

async function hasEligible(db: Db, onlyReplies: boolean): Promise<boolean> {
  let q = db
    .from("whatsapp_outbox")
    .select("id")
    .eq("status", "pending")
    .lte("not_before", new Date().toISOString())
    .limit(1);
  if (onlyReplies) q = q.eq("is_reply", true);
  const { data } = await q;
  return Boolean(data?.length);
}

/** Respostas antigas demais (fila travada por teto ou bot pausado) viram "skipped". */
async function expireStaleReplies(db: Db): Promise<number> {
  const cutoff = new Date(Date.now() - REPLY_TTL_MINUTES * 60_000).toISOString();
  const { data, error } = await db
    .from("whatsapp_outbox")
    .update({ status: "skipped", last_error: `Resposta expirou (mais de ${REPLY_TTL_MINUTES} min na fila).` })
    .eq("status", "pending")
    .eq("is_reply", true)
    .lt("created_at", cutoff)
    // Não mexe na que está sendo enviada agora.
    .or(`locked_until.is.null,locked_until.lt.${new Date().toISOString()}`)
    .select("id");
  if (error) return 0;
  return data?.length ?? 0;
}
