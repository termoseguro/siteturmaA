import "server-only";

import { unstable_cache } from "next/cache";

/**
 * Ponte da Amizade: câmera ao vivo + tempo de travessia.
 *
 * Fonte: a página de utilidades do Compras Paraguai (indicada pelo Rafael), que mostra
 * a câmera do Portal da Cidade Foz ("Ponte da Amizade, sentido Brasil", player da
 * Logicahost) e o tempo estimado de ida e volta. Não há API: o servidor lê o HTML a
 * cada 5 minutos. O link do player tem um token, então ele também é lido da página;
 * se a leitura falhar, usamos o último link conhecido (PONTE_CAMERA_FALLBACK).
 */

export const PONTE_SOURCE_URL = "https://www.comprasparaguai.com.br/utilidades/";

export const PONTE_CAMERA_FALLBACK =
  "https://playerv.logicahost.com.br/video-ip-camera/portovelhomamore//true/false/V2tjeGMyRXhjRmhQU0dSUFVYcFdlbGxxU210alJtdDVVbTA1YVUwd05IZFVSekZQWkcxS1ZFNVhiR3BhZWpBNStS/16:9/V1ZWb1UwMUhUa2xVVkZwTlpWUm5PUT09K1I=/fozpontedaamizadesentidobrasil.stream/";

export const PONTE_CAMERA_CREDIT = "Portal da Cidade Foz";

const USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140 Safari/537.36";

export type Travessia = {
  /** Brasil → Paraguai, em minutos. */
  ida: number | null;
  /** Paraguai → Brasil, em minutos. */
  volta: number | null;
};

export type PonteInfo = {
  cameraUrl: string;
  travessia: Travessia | null;
  /** Quando o servidor leu a fonte (ISO). */
  checkedAt: string;
};

/** HTML → texto corrido (sem scripts, tags e entidades comuns). */
function htmlToText(html: string) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;|&#160;/g, " ")
    .replace(/&rarr;|&#8594;/g, "→")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ");
}

/** "11min", "1h 20min", "1 h", "45 minutos" → minutos. */
export function parseDuration(text: string): number | null {
  const m = text.match(/(\d{1,2})\s*h(?:oras?)?(?:\s*(\d{1,2})\s*min)?|(\d{1,3})\s*min/i);
  if (!m || (m.index ?? 0) > 40) return null;
  const total = m[3] != null ? Number(m[3]) : Number(m[1]) * 60 + Number(m[2] ?? 0);
  return Number.isFinite(total) && total >= 0 && total <= 600 ? total : null;
}

/** Lê ida e volta da seção "Tempo de travessia" (a primeira fronteira é Ciudad del Este). */
export function parseTravessia(html: string): Travessia | null {
  const text = htmlToText(html);
  const start = text.search(/tempo de travessia/i);
  if (start < 0) return null;
  const section = text.slice(start, start + 2500);

  const after = (label: RegExp) => {
    const m = label.exec(section);
    return m ? parseDuration(section.slice(m.index + m[0].length, m.index + m[0].length + 60)) : null;
  };
  const ida = after(/Brasil\s*(?:→|->|>)?\s*Paraguai/i);
  const volta = after(/Paraguai\s*(?:→|->|>)?\s*Brasil/i);
  return ida == null && volta == null ? null : { ida, volta };
}

/** Link do player da câmera, como aparece na página (com o token atual). */
export function parseCameraUrl(html: string): string | null {
  const m = html.match(/https:\/\/playerv\.logicahost\.com\.br\/video-ip-camera\/[^"'\s<>\\]+/);
  return m ? m[0].replace(/&amp;/g, "&") : null;
}

async function fetchPonte(): Promise<PonteInfo> {
  const checkedAt = new Date().toISOString();
  try {
    const res = await fetch(PONTE_SOURCE_URL, {
      cache: "no-store",
      headers: { "user-agent": USER_AGENT, "accept-language": "pt-BR,pt;q=0.9" },
      signal: AbortSignal.timeout(6_000),
    });
    if (!res.ok) throw new Error(`respondeu ${res.status}`);
    const html = await res.text();
    const travessia = parseTravessia(html);
    if (!travessia) console.warn("[ponte] tempo de travessia não encontrado na página");
    return { cameraUrl: parseCameraUrl(html) ?? PONTE_CAMERA_FALLBACK, travessia, checkedAt };
  } catch (err) {
    console.warn("[ponte] utilidades:", err instanceof Error ? err.message : err);
    return { cameraUrl: PONTE_CAMERA_FALLBACK, travessia: null, checkedAt };
  }
}

const cachedPonte = unstable_cache(fetchPonte, ["ponte-info-v2"], { revalidate: 300, tags: ["ponte"] });

export async function getPonteInfo(): Promise<PonteInfo> {
  try {
    return await cachedPonte();
  } catch {
    return { cameraUrl: PONTE_CAMERA_FALLBACK, travessia: null, checkedAt: new Date().toISOString() };
  }
}

/** "11 min", "1 h 05 min". */
export function formatMinutes(min: number) {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} h ${String(m).padStart(2, "0")} min` : `${h} h`;
}
