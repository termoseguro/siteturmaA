import "server-only";
import { cache } from "react";

import { signedAvatarUrls } from "@/lib/storage";

/**
 * URL assinada da foto do próprio aluno, uma vez por requisição
 * (layout e página da home pedem a mesma coisa).
 */
export const getMyAvatarUrl = cache(async (path: string | null | undefined): Promise<string | null> => {
  if (!path) return null;
  const urls = await signedAvatarUrls([path]);
  return urls[path] ?? null;
});
