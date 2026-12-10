import "server-only";
import { z } from "zod";

import type { ActionState } from "@/lib/forms";

/**
 * Proteção contra clique duplo em Server Actions que criam coisas.
 * O formulário manda um `idempotency_key` (ver src/components/admin/use-idempotent-action.ts);
 * repetições com a mesma chave em até 2 minutos recebem a mesma resposta, sem criar de novo.
 * Memória do processo: simples de propósito (mesma ideia do runOnce de src/server/actions/admin.ts).
 */
const TTL_MS = 2 * 60_000;
const recent = new Map<string, { at: number; result: Promise<ActionState> }>();

export async function runOnce<T extends ActionState>(scope: string, formData: FormData, run: () => Promise<T>): Promise<T> {
  const key = z.uuid().safeParse(formData.get("idempotency_key"));
  if (!key.success) return run();

  const now = Date.now();
  for (const [k, v] of recent) if (now - v.at > TTL_MS) recent.delete(k);

  const id = `${scope}:${key.data}`;
  const existing = recent.get(id);
  if (existing) return existing.result as Promise<T>;

  const result = run();
  recent.set(id, { at: now, result });
  const settled = await result.catch((e: unknown) => {
    recent.delete(id);
    throw e;
  });
  if (!settled.ok) recent.delete(id);
  return settled;
}
