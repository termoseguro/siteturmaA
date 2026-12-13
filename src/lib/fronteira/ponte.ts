import "server-only";

import { unstable_cache } from "next/cache";

/**
 * Câmera ao vivo da Ponte da Amizade.
 *
 * Não existe câmera oficial aberta. A transmissão pública mais estável é a do canal
 * "Transmissão Ao Vivo Cidade" (@TVC-BR) no YouTube, 24h, com a ponte, a aduana e
 * Ciudad del Este. O canal às vezes troca de live (o id do vídeo muda) e nem toda
 * live aceita tocar fora do YouTube. Por isso o servidor descobre, a cada 10 minutos,
 * qual vídeo está AO VIVO e liberado para incorporar, e o site toca esse id direto.
 * Para trocar de fonte, mude CHANNEL_LIVE_URL e KNOWN_VIDEO_IDS.
 */

export const PONTE_CHANNEL = {
  name: "Transmissão Ao Vivo Cidade",
  liveUrl: "https://www.youtube.com/@TVC-BR/live",
} as const;

/** Lives do canal que já mostraram a ponte (tentadas antes da live "padrão" do canal). */
const KNOWN_VIDEO_IDS = ["Tldo8RNCT-0"];

const USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140 Safari/537.36";

export type PonteLive = { videoId: string; title: string | null } | null;

async function fetchText(url: string) {
  const res = await fetch(url, {
    cache: "no-store",
    headers: { "user-agent": USER_AGENT, "accept-language": "pt-BR,pt;q=0.9" },
    signal: AbortSignal.timeout(6_000),
  });
  if (!res.ok) throw new Error(`${url} respondeu ${res.status}`);
  return res.text();
}

/** O vídeo está ao vivo agora e pode tocar dentro de outro site? */
async function checkVideo(videoId: string): Promise<PonteLive> {
  const html = await fetchText(`https://www.youtube.com/watch?v=${videoId}&hl=pt`);
  const live = /"isLiveNow":true/.test(html) || /"isLive":true/.test(html);
  const embeddable = /"playableInEmbed":true/.test(html);
  const playable = /"playabilityStatus":\{"status":"OK"/.test(html);
  if (!live || !embeddable || !playable) return null;
  const title = html.match(/<meta name="title" content="([^"]*)"/)?.[1] ?? null;
  return { videoId, title };
}

/** Id da live que o canal mostra em /@canal/live. */
async function channelLiveId(): Promise<string | null> {
  const html = await fetchText(PONTE_CHANNEL.liveUrl);
  return (
    html.match(/<link rel="canonical" href="https:\/\/www\.youtube\.com\/watch\?v=([\w-]{11})"/)?.[1] ??
    html.match(/"videoId":"([\w-]{11})"/)?.[1] ??
    null
  );
}

async function findLive(): Promise<PonteLive> {
  const tried = new Set<string>();
  const candidates = [...KNOWN_VIDEO_IDS];
  try {
    const fromChannel = await channelLiveId();
    if (fromChannel) candidates.push(fromChannel);
  } catch (err) {
    console.warn("[ponte] canal:", err instanceof Error ? err.message : err);
  }
  for (const id of candidates) {
    if (tried.has(id)) continue;
    tried.add(id);
    try {
      const ok = await checkVideo(id);
      if (ok) return ok;
    } catch (err) {
      console.warn(`[ponte] ${id}:`, err instanceof Error ? err.message : err);
    }
  }
  console.warn("[ponte] nenhuma live disponível:", [...tried].join(", "));
  return null;
}

const cachedLive = unstable_cache(findLive, ["ponte-live-v1"], { revalidate: 600, tags: ["ponte"] });

/** A live da ponte que está no ar agora (ou null se nenhuma estiver tocando). */
export async function getPonteLive(): Promise<PonteLive> {
  try {
    return await cachedLive();
  } catch {
    return null;
  }
}

export function ponteEmbedUrl(videoId: string) {
  return `https://www.youtube.com/embed/${videoId}?autoplay=1&mute=1&playsinline=1&rel=0&modestbranding=1`;
}
