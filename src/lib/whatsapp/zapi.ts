import "server-only";

/**
 * Cliente fino da Z-API (https://developer.z-api.io).
 *
 *   URL:    {ZAPI_BASE_URL}/instances/{ZAPI_INSTANCE_ID}/token/{ZAPI_INSTANCE_TOKEN}/<rota>
 *   Header: Client-Token: {ZAPI_CLIENT_TOKEN}   (token de segurança da conta)
 *
 * Rotas usadas: POST /send-text, GET /status, GET /groups?page=&pageSize=.
 * Sem as envs, zapiConfig() devolve null e nada é chamado (bot "desligado").
 * A URL leva o token da instância: nunca logue a URL nem o corpo de erro cru.
 */

export type ZapiConfig = { baseUrl: string; instanceId: string; instanceToken: string; clientToken: string };

export function zapiConfig(): ZapiConfig | null {
  const instanceId = process.env.ZAPI_INSTANCE_ID?.trim();
  const instanceToken = process.env.ZAPI_INSTANCE_TOKEN?.trim();
  const clientToken = process.env.ZAPI_CLIENT_TOKEN?.trim();
  if (!instanceId || !instanceToken || !clientToken) return null;
  const baseUrl = (process.env.ZAPI_BASE_URL?.trim() || "https://api.z-api.io").replace(/\/+$/, "");
  return { baseUrl, instanceId, instanceToken, clientToken };
}

export class ZapiError extends Error {
  /** Código HTTP (null = rede/tempo esgotado). */
  readonly status: number | null;
  /** Vale tentar de novo depois? (rede, tempo esgotado, 429, 5xx) */
  readonly retryable: boolean;
  constructor(message: string, status: number | null, retryable: boolean) {
    super(message);
    this.name = "ZapiError";
    this.status = status;
    this.retryable = retryable;
  }
}

async function request<T>(
  cfg: ZapiConfig,
  path: string,
  init: { method: "GET" | "POST" | "PUT"; body?: unknown; timeoutMs?: number },
): Promise<T> {
  const url = `${cfg.baseUrl}/instances/${encodeURIComponent(cfg.instanceId)}/token/${encodeURIComponent(cfg.instanceToken)}${path}`;
  let res: Response;
  try {
    res = await fetch(url, {
      method: init.method,
      headers: { "Client-Token": cfg.clientToken, "Content-Type": "application/json", Accept: "application/json" },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      signal: AbortSignal.timeout(init.timeoutMs ?? 10_000),
      cache: "no-store",
    });
  } catch (e) {
    const timeout = e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError");
    throw new ZapiError(timeout ? "Z-API não respondeu a tempo." : "Falha de rede ao falar com a Z-API.", null, true);
  }

  const text = await res.text().catch(() => "");
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  const apiError =
    data && typeof data === "object" && "error" in data && typeof (data as { error: unknown }).error === "string"
      ? (data as { error: string }).error
      : null;

  if (!res.ok) {
    const retryable = res.status === 429 || res.status >= 500;
    const detail = apiError ?? (res.status === 401 || res.status === 403 ? "credenciais recusadas" : `HTTP ${res.status}`);
    throw new ZapiError(`Z-API: ${detail.slice(0, 200)}`, res.status, retryable);
  }
  return data as T;
}

export type ZapiStatus = { connected: boolean; smartphoneConnected: boolean; error: string | null };

/** GET /status: a instância está conectada ao WhatsApp? */
export async function getZapiStatus(cfg: ZapiConfig, timeoutMs = 5_000): Promise<ZapiStatus> {
  const data = await request<{ connected?: boolean; smartphoneConnected?: boolean; error?: string }>(cfg, "/status", {
    method: "GET",
    timeoutMs,
  });
  return {
    connected: Boolean(data?.connected),
    smartphoneConnected: Boolean(data?.smartphoneConnected),
    error: typeof data?.error === "string" ? data.error : null,
  };
}

export type SendTextInput = {
  phone: string;
  message: string;
  /** Segundos de "digitando..." antes de enviar (1-15). */
  delayTyping?: number;
  /** Atraso antes do envio (1-15 s). Sem ele a Z-API usa 1-3 s. */
  delayMessage?: number;
  /** Responde citando esta mensagem (o balão aparece "em resposta a"). */
  replyToMessageId?: string;
};

export type SendResult = { messageId: string; zaapId: string | null };

/** POST /send-text. */
export async function sendZapiText(cfg: ZapiConfig, input: SendTextInput, timeoutMs = 20_000): Promise<SendResult> {
  const clamp = (n: number | undefined) => (n === undefined ? undefined : Math.min(15, Math.max(1, Math.round(n))));
  const data = await request<{ messageId?: string; id?: string; zaapId?: string; error?: string }>(cfg, "/send-text", {
    method: "POST",
    body: {
      phone: input.phone,
      message: input.message,
      ...(input.delayTyping ? { delayTyping: clamp(input.delayTyping) } : {}),
      ...(input.delayMessage ? { delayMessage: clamp(input.delayMessage) } : {}),
      ...(input.replyToMessageId ? { messageId: input.replyToMessageId } : {}),
    },
    timeoutMs,
  });
  const messageId = data?.messageId ?? data?.id;
  if (!messageId) {
    // 200 sem id: a Z-API recusou (ex.: número inválido). Não adianta repetir igual.
    throw new ZapiError(`Z-API: ${data?.error ?? "resposta sem messageId"}`.slice(0, 200), 200, false);
  }
  return { messageId, zaapId: data?.zaapId ?? null };
}

export type ZapiGroup = { id: string; name: string };

/** GET /groups (paginado). Só faz sentido com a instância conectada. */
export async function listZapiGroups(cfg: ZapiConfig, maxPages = 4, pageSize = 50): Promise<ZapiGroup[]> {
  const out: ZapiGroup[] = [];
  for (let page = 1; page <= maxPages; page++) {
    const data = await request<{ phone?: string; name?: string; isGroup?: boolean | string }[]>(
      cfg,
      `/groups?page=${page}&pageSize=${pageSize}`,
      { method: "GET", timeoutMs: 8_000 },
    );
    const rows = Array.isArray(data) ? data : [];
    for (const g of rows) {
      if (g?.phone && String(g.isGroup) !== "false") out.push({ id: g.phone, name: g.name?.trim() || g.phone });
    }
    if (rows.length < pageSize) break;
  }
  return out;
}
