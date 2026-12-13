import { ArrowDownRight, ArrowUpRight } from "lucide-react";

import type { Cambio, Rate } from "@/lib/fronteira/cambio";
import { formatARS, formatBRL, formatPYG, formatSourceStamp } from "@/lib/fronteira/format";
import { cn } from "@/lib/utils";

/** Variação do dia: só aparece quando mexeu (0% não diz nada). */
function Variation({ rate }: { rate: Rate }) {
  if (rate.variation == null || rate.variation === 0) return null;
  const up = rate.variation > 0;
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  return (
    <span data-numeric className={cn("inline-flex items-center gap-0.5 text-xs font-semibold", up ? "text-destructive" : "text-success")}>
      <Icon className="size-3.5" aria-hidden />
      {Math.abs(rate.variation).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%
      <span className="sr-only">{up ? " de alta hoje" : " de queda hoje"}</span>
    </span>
  );
}

function Tile({ label, value, hint, children }: { label: string; value: string; hint: string; children?: React.ReactNode }) {
  return (
    <div className="bg-muted/60 flex min-w-0 flex-col gap-1 rounded-2xl px-3 py-3">
      <span className="text-muted-foreground truncate text-xs font-semibold">{label}</span>
      <span data-numeric className="truncate text-lg leading-tight font-extrabold tracking-[-0.02em]">
        {value}
      </span>
      <span className="text-muted-foreground flex flex-wrap items-center gap-x-1.5 text-xs">
        {hint}
        {children}
      </span>
    </div>
  );
}

/**
 * As três cotações que a turma mais usa: o dólar em reais e quanto 1 real vale em
 * guarani e em peso (calculado a partir do dólar da fronteira).
 */
export function CambioTiles({ cambio }: { cambio: Cambio }) {
  const { fronteira, bras } = cambio;
  if (!fronteira) return null;
  const { brl, pyg, ars } = fronteira.usd;
  return (
    <div className="grid grid-cols-3 gap-2">
      <Tile label="Dólar" value={formatBRL(brl.value)} hint="US$ 1">
        <Variation rate={brl} />
      </Tile>
      <Tile label="Guarani" value={formatPYG(bras?.transferencia ?? pyg.value / brl.value)} hint="por R$ 1" />
      {ars ? (
        <Tile label="Peso arg." value={formatARS(ars.value / brl.value)} hint="por R$ 1" />
      ) : (
        <Tile label="Dólar em ₲" value={formatPYG(pyg.value)} hint="US$ 1">
          <Variation rate={pyg} />
        </Tile>
      )}
    </div>
  );
}

/** Linha com de onde veio cada número e quando foi atualizado. */
export function CambioSourceNote({ cambio, className }: { cambio: Cambio; className?: string }) {
  const stamp = formatSourceStamp(cambio.fronteira?.updatedAt ?? null);
  const parts: string[] = [];
  if (cambio.fronteira) parts.push(`Dólar e peso: Compras Paraguai${stamp ? ` (${stamp})` : ""}`);
  if (cambio.bras?.transferencia)
    parts.push(`guarani: Brás Câmbio, transferência${cambio.bras.updatedAt ? ` (${cambio.bras.updatedAt})` : ""}`);
  else if (cambio.fronteira) parts.push("guarani: calculado pelo dólar da fronteira");
  if (!parts.length) return null;
  return <p className={cn("text-muted-foreground text-xs text-pretty", className)}>{parts.join(" · ")}.</p>;
}
