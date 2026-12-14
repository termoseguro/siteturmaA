import "server-only";

/**
 * Cliente de IA no formato "chat completions" da OpenAI, que Gemini, Groq e
 * NVIDIA aceitam. Tenta os provedores em ordem; se um falhar (cota estourada,
 * fora do ar, demora), passa para o próximo. Nenhum dado pessoal entra aqui:
 * quem chama já passou o texto por `stripPersonalData`.
 *
 * Ordem padrão (cada um só entra se a chave existir):
 *   1. Gemini Flash-Lite  (GEMINI_API_KEY, GEMINI_MODEL)          rápido, bom em português
 *   2. Gemini Flash       (GEMINI_FALLBACK_MODEL)                 reserva no mesmo provedor
 *   3. Groq               (GROQ_API_KEY, GROQ_MODEL)               reserva (cota grátis pequena)
 *   4. NVIDIA Nemotron    (NVIDIA_API_KEY, NVIDIA_MODEL)           reserva (termos de teste)
 */

export type ChatMessage =
  | { role: "system" | "user"; content: string }
  | { role: "assistant"; content: string | null; tool_calls?: ToolCall[] }
  | { role: "tool"; tool_call_id: string; content: string };

export type ToolCall = { id: string; type: "function"; function: { name: string; arguments: string } };

export type ToolSpec = {
  type: "function";
  function: { name: string; description: string; parameters: Record<string, unknown> };
};

type Provider = {
  name: string;
  baseUrl: string;
  apiKey: string;
  model: string;
  /** Campos extras do corpo (ex.: desligar o "pensar" do Nemotron). */
  extra?: Record<string, unknown>;
  timeoutMs: number;
};

export type ChatResult = { message: { content: string | null; tool_calls?: ToolCall[] }; provider: string };

export class LlmUnavailableError extends Error {}

/**
 * Provedor que acabou de falhar (demora, cota, fora do ar) fica de molho por um
 * minuto nesta instância: as próximas perguntas vão direto para o seguinte,
 * sem esperar o mesmo tempo de novo.
 */
const COOLDOWN_MS = 60_000;
const coolingUntil = new Map<string, number>();

export function aiProviders(): Provider[] {
  const env = process.env;
  const list: Provider[] = [];
  if (env.GEMINI_API_KEY) {
    const base = "https://generativelanguage.googleapis.com/v1beta/openai";
    const main = env.GEMINI_MODEL || "gemini-flash-lite-latest";
    // Gemini 3+ sempre "pensa" antes de responder; "minimal" deixa rápido (aqui não precisa raciocínio longo).
    const effort = env.GEMINI_REASONING_EFFORT ?? "minimal";
    const extra = effort ? { reasoning_effort: effort } : undefined;
    list.push({ name: `gemini:${main}`, baseUrl: base, apiKey: env.GEMINI_API_KEY, model: main, extra, timeoutMs: 9_000 });
    const fb = env.GEMINI_FALLBACK_MODEL ?? "gemini-flash-latest";
    if (fb && fb !== main) list.push({ name: `gemini:${fb}`, baseUrl: base, apiKey: env.GEMINI_API_KEY, model: fb, extra, timeoutMs: 9_000 });
  }
  if (env.GROQ_API_KEY) {
    const model = env.GROQ_MODEL || "openai/gpt-oss-120b";
    list.push({ name: `groq:${model}`, baseUrl: "https://api.groq.com/openai/v1", apiKey: env.GROQ_API_KEY, model, timeoutMs: 8_000 });
  }
  if (env.NVIDIA_API_KEY) {
    const model = env.NVIDIA_MODEL || "nvidia/nemotron-3-ultra-550b-a55b";
    list.push({
      name: `nvidia:${model}`,
      baseUrl: "https://integrate.api.nvidia.com/v1",
      apiKey: env.NVIDIA_API_KEY,
      model,
      extra: { chat_template_kwargs: { enable_thinking: false } },
      timeoutMs: 15_000,
    });
  }
  return list;
}

export function aiConfigured(): boolean {
  return aiProviders().length > 0;
}

/**
 * Uma rodada de conversa com ferramentas. `toolChoice: "required"` obriga a IA
 * a chamar uma ferramenta (a resposta final também é uma ferramenta, `responder`).
 * `deadline` = instante (ms) a partir do qual não se tenta mais nenhum provedor.
 */
export async function chat(
  messages: ChatMessage[],
  tools: ToolSpec[],
  opts: { deadline: number; toolChoice?: "auto" | "required"; skip?: Set<string> },
): Promise<ChatResult> {
  const errors: string[] = [];
  const providers = aiProviders();
  const now = Date.now();
  // Todos de molho? Tenta mesmo assim (melhor arriscar do que não responder).
  const available = providers.filter((p) => (coolingUntil.get(p.name) ?? 0) <= now);
  for (const p of available.length ? available : providers) {
    if (opts.skip?.has(p.name)) continue;
    const left = opts.deadline - Date.now();
    if (left < 1_500) break;
    try {
      const t0 = Date.now();
      const message = await callProvider(p, messages, tools, opts.toolChoice ?? "required", Math.min(p.timeoutMs, left));
      coolingUntil.delete(p.name);
      console.info(`[ia] ${p.name} respondeu em ${Date.now() - t0} ms`);
      return { message, provider: p.name };
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      errors.push(`${p.name}: ${msg}`);
      console.warn(`[ia] ${p.name} falhou: ${msg}`);
      coolingUntil.set(p.name, Date.now() + COOLDOWN_MS);
      opts.skip?.add(p.name); // nas próximas rodadas desta pergunta, pula
    }
  }
  throw new LlmUnavailableError(errors.join(" | ") || "nenhum provedor de IA configurado");
}

async function callProvider(p: Provider, messages: ChatMessage[], tools: ToolSpec[], toolChoice: "auto" | "required", timeoutMs: number) {
  const started = Date.now();
  try {
    return await callOnce(p, messages, tools, toolChoice, timeoutMs);
  } catch (e) {
    // Modelo que não aceita algum parâmetro opcional (reasoning_effort, tool_choice "required"):
    // tenta uma vez no formato mais simples.
    const msg = e instanceof Error ? e.message : "";
    const left = timeoutMs - (Date.now() - started);
    if (/HTTP 400/.test(msg) && left > 1_500) {
      return callOnce({ ...p, extra: undefined }, messages, tools, "auto", left);
    }
    throw e;
  }
}

async function callOnce(
  p: Provider,
  messages: ChatMessage[],
  tools: ToolSpec[],
  toolChoice: "auto" | "required",
  timeoutMs: number,
) {
  const res = await fetch(`${p.baseUrl}/chat/completions`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${p.apiKey}` },
    body: JSON.stringify({
      model: p.model,
      messages,
      tools,
      tool_choice: toolChoice,
      temperature: 0,
      max_tokens: 700,
      ...p.extra,
    }),
    signal: AbortSignal.timeout(timeoutMs),
    cache: "no-store",
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`HTTP ${res.status} ${text.slice(0, 200)}`);
  let data: { choices?: { message?: { content?: string | null; tool_calls?: ToolCall[] } }[] };
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("resposta não é JSON");
  }
  const message = data.choices?.[0]?.message;
  if (!message) throw new Error("resposta sem mensagem");
  return { content: message.content ?? null, tool_calls: message.tool_calls?.filter((c) => c?.function?.name) };
}
