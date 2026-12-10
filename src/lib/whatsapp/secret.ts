import "server-only";

import { createHash, timingSafeEqual } from "node:crypto";

/**
 * Compara dois segredos em tempo constante. Os dois lados viram SHA-256 antes,
 * então tamanhos diferentes também não vazam pelo tempo de resposta.
 */
export function safeEqual(received: string | null | undefined, expected: string | null | undefined): boolean {
  if (!received || !expected) return false;
  const a = createHash("sha256").update(received).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

/** Confere "Authorization: Bearer <CRON_SECRET>". Sem CRON_SECRET configurado, ninguém passa. */
export function isCronAuthorized(request: Request): boolean {
  const expected = process.env.CRON_SECRET;
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  return safeEqual(token, expected);
}
