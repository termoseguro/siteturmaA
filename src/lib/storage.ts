import "server-only";

import { createClient } from "@/lib/supabase/server";

const AVATAR_BUCKET = "avatars";

/**
 * Gera URLs temporárias (1h) para fotos do bucket privado de avatares.
 * Usa a sessão do usuário, então o RLS do Storage decide quem pode ver.
 */
export async function signedAvatarUrls(paths: (string | null | undefined)[]): Promise<Record<string, string>> {
  const unique = [...new Set(paths.filter((p): p is string => Boolean(p)))];
  if (unique.length === 0) return {};
  const supabase = await createClient();
  const { data } = await supabase.storage.from(AVATAR_BUCKET).createSignedUrls(unique, 3600);
  const out: Record<string, string> = {};
  for (const item of data ?? []) {
    if (item.path && item.signedUrl) out[item.path] = item.signedUrl;
  }
  return out;
}

/** URLs temporárias (1h) das fotos dos classificados (bucket privado; RLS: só aprovados). */
export async function signedClassifiedUrls(paths: (string | null | undefined)[]): Promise<Record<string, string>> {
  const unique = [...new Set(paths.filter((p): p is string => Boolean(p)))];
  if (unique.length === 0) return {};
  const supabase = await createClient();
  const { data } = await supabase.storage.from("classifieds").createSignedUrls(unique, 3600);
  const out: Record<string, string> = {};
  for (const item of data ?? []) {
    if (item.path && item.signedUrl) out[item.path] = item.signedUrl;
  }
  return out;
}

/** URLs temporárias (1h) das fotos do mural (bucket privado; RLS: só aprovados). */
export async function signedPostUrls(paths: (string | null | undefined)[]): Promise<Record<string, string>> {
  const unique = [...new Set(paths.filter((p): p is string => Boolean(p)))];
  if (unique.length === 0) return {};
  const supabase = await createClient();
  const { data } = await supabase.storage.from("posts").createSignedUrls(unique, 3600);
  const out: Record<string, string> = {};
  for (const item of data ?? []) {
    if (item.path && item.signedUrl) out[item.path] = item.signedUrl;
  }
  return out;
}

/** URLs temporárias (1h) de um bucket privado qualquer (fotos dos lotes de compra coletiva). */
export async function signedUrlsFor(bucket: "board" | "funds" | "photos", paths: (string | null | undefined)[]): Promise<Record<string, string>> {
  const unique = [...new Set(paths.filter((p): p is string => Boolean(p)))];
  if (unique.length === 0) return {};
  const supabase = await createClient();
  const { data } = await supabase.storage.from(bucket).createSignedUrls(unique, 3600);
  const out: Record<string, string> = {};
  for (const item of data ?? []) {
    if (item.path && item.signedUrl) out[item.path] = item.signedUrl;
  }
  return out;
}

/** URL pública do logo de parceiro (bucket público 'partners'). */
export async function partnerLogoUrl(path: string | null | undefined): Promise<string | null> {
  if (!path) return null;
  const supabase = await createClient();
  return supabase.storage.from("partners").getPublicUrl(path).data.publicUrl;
}
