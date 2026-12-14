import "server-only";

import { unstable_cache } from "next/cache";

/**
 * Câmbio do dia na fronteira.
 *
 * Nem o Compras Paraguai nem a Brás Câmbio têm API pública. As duas páginas, porém,
 * já vêm com as cotações no HTML (renderizado no servidor), então lemos de lá:
 *
 * - Compras Paraguai (/historico-cotacao/): o "dólar da fronteira" em real, guarani
 *   e peso argentino, num objeto `rates` embutido na página. É a fonte principal.
 * - Brás Câmbio (/es): quantos guaranis a casa paga por 1 real (transferência e retirada).
 *
 * Cada fonte fica em cache no servidor por 30 minutos (no máximo ~48 acessos por dia
 * a cada site, não importa quantos alunos abram a home). Se a leitura falhar, o cache
 * continua servindo o último valor bom; sem nenhum valor, o bloco mostra "indisponível".
 */

const REVALIDATE_S = 30 * 60;
const TIMEOUT_MS = 6_000;
const USER_AGENT = "Mozilla/5.0 (compatible; PortalDaTurma/1.0; cotacao a cada 30 min)";

export const CAMBIO_SOURCES = {
  comprasParaguai: { name: "Compras Paraguai", url: "https://www.comprasparaguai.com.br/historico-cotacao/" },
  brasCambio: { name: "Brás Câmbio", url: "https://brascambio.com.py/es" },
  /** Plano B: quadro de Ciudad del Este da Maxicambios (XML público, guaranis por moeda). */
  maxiCde: { name: "Maxicambios (Ciudad del Este)", url: "http://cotizext.maxicambios.com.py/cotiza_cde.xml" },
  /** Plano C: câmbio internacional de referência, API aberta (não é o da fronteira, mas evita tela vazia). */
  erApi: { name: "câmbio internacional", url: "https://open.er-api.com/v6/latest/USD" },
} as const;

export type Rate = { value: number; variation: number | null };

export type FronteiraRates = {
  /** Quanto custa 1 dólar em reais, guaranis e pesos argentinos (casas de câmbio da fronteira). */
  usd: { brl: Rate; pyg: Rate; ars: Rate | null };
  /** Data/hora da cotação como a fonte publica (horário local da fronteira, sem fuso). */
  updatedAt: string | null;
  /** Nome da fonte que respondeu (o Compras Paraguai é a principal). */
  source: string;
};

export type BrasRates = {
  /** Guaranis por 1 real. */
  transferencia: number | null;
  retirada: number | null;
  /** "12/12 21:11", como a casa publica. */
  updatedAt: string | null;
};

export type Cambio = {
  fronteira: FronteiraRates | null;
  bras: BrasRates | null;
};

async function fetchHtml(url: string): Promise<string> {
  const res = await fetch(url, {
    cache: "no-store", // o cache é o unstable_cache abaixo (guarda só os números, não a página inteira)
    headers: { "user-agent": USER_AGENT, accept: "text/html" },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`${url} respondeu ${res.status}`);
  return res.text();
}

/** Garante que o número faz sentido antes de mostrar (evita exibir lixo se a página mudar). */
function inRange(n: number, min: number, max: number) {
  return Number.isFinite(n) && n >= min && n <= max;
}

// ----- Compras Paraguai -------------------------------------------------------

/**
 * A página traz, no payload do React, algo como
 * `"dollar_real":{"value":5.8,"date":"2026-12-13T15:45:10","variation":0}`
 * (com as aspas escapadas). O `\\*` aceita as duas formas.
 */
function readComprasRate(html: string, key: string): (Rate & { date: string }) | null {
  const re = new RegExp(
    `${key}\\\\*":\\{\\\\*"value\\\\*":(-?[\\d.]+),\\\\*"date\\\\*":\\\\*"([^"\\\\]+)\\\\*",\\\\*"variation\\\\*":(-?[\\d.]+|null)`,
  );
  const m = html.match(re);
  if (!m) return null;
  const variation = m[3] === "null" ? null : Number(m[3]);
  return { value: Number(m[1]), date: m[2], variation: Number.isFinite(variation) ? variation : null };
}

export function parseComprasParaguai(html: string): FronteiraRates {
  const brl = readComprasRate(html, "dollar_real");
  const pyg = readComprasRate(html, "dollar_guarani");
  const ars = readComprasRate(html, "dollar_peso");
  if (!brl || !inRange(brl.value, 1, 30)) throw new Error("Compras Paraguai: dólar→real não encontrado");
  if (!pyg || !inRange(pyg.value, 2_000, 20_000)) throw new Error("Compras Paraguai: dólar→guarani não encontrado");
  return {
    usd: {
      brl: { value: brl.value, variation: brl.variation },
      pyg: { value: pyg.value, variation: pyg.variation },
      ars: ars && inRange(ars.value, 50, 20_000) ? { value: ars.value, variation: ars.variation } : null,
    },
    updatedAt: brl.date,
    source: CAMBIO_SOURCES.comprasParaguai.name,
  };
}

// ----- Plano B: Maxicambios CDE ---------------------------------------------------

/** "7210" / "6,70" → número (no quadro de CDE a vírgula é o decimal). */
function parseMaxiNumber(s: string) {
  return Number(s.trim().replace(/\./g, "").replace(",", "."));
}

/** Lê o XML `<cotizaciones><moneda><tipo>EFECTIVO</tipo><pais>EEUU</pais><compra>…` (guaranis por moeda). */
export function parseMaxiCde(xml: string): FronteiraRates {
  const mid: Record<string, number> = {};
  for (const block of xml.match(/<moneda>[\s\S]*?<\/moneda>/g) ?? []) {
    const tag = (t: string) => block.match(new RegExp(`<${t}>([^<]*)</${t}>`))?.[1]?.trim() ?? "";
    if (tag("tipo") !== "EFECTIVO") continue;
    const compra = parseMaxiNumber(tag("compra"));
    const venta = parseMaxiNumber(tag("venta"));
    if (compra > 0 && venta > 0) mid[tag("pais")] = (compra + venta) / 2;
  }
  const usdPyg = mid["EEUU"];
  const brlPyg = mid["Brasil"];
  const arsPyg = mid["Argentina"];
  if (!inRange(usdPyg, 2_000, 20_000)) throw new Error("Maxicambios: dólar não encontrado");
  if (!inRange(brlPyg, 300, 5_000)) throw new Error("Maxicambios: real não encontrado");
  const ars = arsPyg > 0 ? usdPyg / arsPyg : NaN;
  return {
    usd: {
      brl: { value: usdPyg / brlPyg, variation: null },
      pyg: { value: usdPyg, variation: null },
      ars: inRange(ars, 50, 20_000) ? { value: ars, variation: null } : null,
    },
    updatedAt: null, // o quadro usa "dd/mm/aaaa - hh:mm"; a tela mostra a fonte em vez da hora
    source: CAMBIO_SOURCES.maxiCde.name,
  };
}

// ----- Plano C: câmbio internacional ----------------------------------------------

export function parseErApi(json: unknown): FronteiraRates {
  const data = json as { result?: string; rates?: Record<string, number> };
  const r = data.rates ?? {};
  if (data.result !== "success" || !inRange(r.BRL, 1, 30) || !inRange(r.PYG, 2_000, 20_000)) {
    throw new Error("câmbio internacional: resposta inválida");
  }
  return {
    usd: {
      brl: { value: r.BRL, variation: null },
      pyg: { value: r.PYG, variation: null },
      ars: inRange(r.ARS, 50, 20_000) ? { value: r.ARS, variation: null } : null,
    },
    updatedAt: null,
    source: CAMBIO_SOURCES.erApi.name,
  };
}

async function fetchJson(url: string): Promise<unknown> {
  const res = await fetch(url, {
    cache: "no-store",
    headers: { "user-agent": USER_AGENT, accept: "application/json" },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`${url} respondeu ${res.status}`);
  return res.json();
}

/** Dólar da fronteira: Compras Paraguai; se recusar, Maxicambios de CDE; por último, o internacional. */
async function fetchFronteira(): Promise<FronteiraRates> {
  const attempts: [string, () => Promise<FronteiraRates>][] = [
    ["Compras Paraguai", async () => parseComprasParaguai(await fetchHtml(CAMBIO_SOURCES.comprasParaguai.url))],
    ["Maxicambios", async () => parseMaxiCde(await fetchHtml(CAMBIO_SOURCES.maxiCde.url))],
    ["internacional", async () => parseErApi(await fetchJson(CAMBIO_SOURCES.erApi.url))],
  ];
  const errors: string[] = [];
  for (const [label, run] of attempts) {
    try {
      const rates = await run();
      if (errors.length) console.warn(`[cambio] usando ${label}; antes falharam: ${errors.join(" | ")}`);
      return rates;
    } catch (err) {
      errors.push(`${label}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
  throw new Error(errors.join(" | "));
}

// ----- Brás Câmbio --------------------------------------------------------------

/** "1.030" (milhar com ponto) ou "5,880" (decimal com vírgula) → número. */
function parseLocaleNumber(s: string) {
  return Number(s.replace(/\./g, "").replace(",", "."));
}

export function parseBrasCambio(html: string): BrasRates {
  const i = html.search(/Gs por 1 Real/i);
  if (i < 0) throw new Error("Brás Câmbio: cartão do guarani não encontrado");
  // Os dois valores do cartão (transferência, retirada/delivery) vêm logo depois do título.
  const card = html.slice(i, i + 2_500);
  let values = [...card.matchAll(/font-mono[^>]*>\s*([\d.,]+)\s*</g)]
    .map((m) => parseLocaleNumber(m[1]))
    .filter((v) => inRange(v, 300, 5_000));
  // Plano B: o HTML do servidor às vezes vem sem a classe font-mono; lê os números do texto do cartão.
  const cardText = card.replace(/<!--[\s\S]*?-->/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  if (values.length === 0) {
    values = [...cardText.matchAll(/(?<![\d.,])(\d{1}\.\d{3}|\d{3,4})(?:,\d+)?(?![\d.,])/g)]
      .map((m) => parseLocaleNumber(m[0]))
      .filter((v) => inRange(v, 300, 5_000));
  }
  const [transferencia = null, retirada = null] = values;
  if (transferencia == null && retirada == null) {
    throw new Error(`Brás Câmbio: valores não encontrados. Trecho: ${cardText.slice(0, 300)}`);
  }
  const updated = html.match(/A[CT]{1,2}UALIZADA\s+(\d{2}\/\d{2}\s+\d{2}:\d{2})/i)?.[1] ?? null;
  return { transferencia, retirada, updatedAt: updated };
}

// ----- Cache --------------------------------------------------------------------

const cachedFronteira = unstable_cache(
  fetchFronteira,
  ["cambio-fronteira-v2"],
  { revalidate: REVALIDATE_S, tags: ["cambio"] },
);

const cachedBras = unstable_cache(
  async () => parseBrasCambio(await fetchHtml(CAMBIO_SOURCES.brasCambio.url)),
  ["cambio-bras-v2"],
  { revalidate: REVALIDATE_S, tags: ["cambio"] },
);

async function safe<T>(label: string, fn: () => Promise<T>): Promise<T | null> {
  try {
    return await fn();
  } catch (err) {
    console.warn(`[cambio] ${label}:`, err instanceof Error ? err.message : err);
    return null;
  }
}

/** Cotações do dia (cada fonte pode faltar sozinha; a tela mostra o que tiver). */
export async function getCambio(): Promise<Cambio> {
  const [fronteira, bras] = await Promise.all([
    safe("dólar da fronteira", cachedFronteira),
    safe("Brás Câmbio", cachedBras),
  ]);
  return { fronteira, bras };
}
