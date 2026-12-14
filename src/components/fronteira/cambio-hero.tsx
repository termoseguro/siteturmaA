import { ArrowDownRight, ArrowRight, ArrowUpRight } from "lucide-react";

import { HeroCard, HeroInset } from "@/components/brand/hero-card";
import { Flag, type FlagCode } from "@/components/fronteira/flag";
import type { Cambio, Rate } from "@/lib/fronteira/cambio";
import { formatARS, formatBRL, formatPYG, formatSourceStamp } from "@/lib/fronteira/format";

const int = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 });

function Trend({ rate }: { rate: Rate }) {
  if (rate.variation == null || rate.variation === 0) return null;
  const up = rate.variation > 0;
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  return (
    <span data-numeric className="inline-flex w-fit items-center gap-0.5 rounded-full bg-white/18 px-1.5 py-0.5 text-[0.7rem] font-bold">
      <Icon className="size-3" aria-hidden />
      {Math.abs(rate.variation).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%
      <span className="sr-only">{up ? " de alta hoje" : " de queda hoje"}</span>
    </span>
  );
}

function MiniRate({ flags, label, value, rate }: { flags: FlagCode[]; label: string; value: string; rate?: Rate }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5 px-3 py-3">
      <span className="flex items-center gap-1.5">
        <span className="flex -space-x-1.5">
          {flags.map((f) => (
            <Flag key={f} code={f} className="size-5 ring-2 ring-white/30" />
          ))}
        </span>
      </span>
      <span className="truncate text-[0.72rem] font-semibold text-white/85">{label}</span>
      <span data-numeric className="truncate text-[1.05rem] leading-tight font-extrabold tracking-[-0.02em]">
        {value}
      </span>
      {rate ? <Trend rate={rate} /> : null}
    </div>
  );
}

/**
 * O "momento" da tela de câmbio: quanto vale R$ 1 em guarani, bem grande,
 * e embaixo o dólar e o peso. Cores da marca para chamar o olho.
 */
export function CambioHero({ cambio, compact = false }: { cambio: Cambio; compact?: boolean }) {
  const { fronteira, bras } = cambio;
  if (!fronteira) return null;
  const { brl, pyg, ars } = fronteira.usd;
  const pygPorReal = bras?.transferencia ?? pyg.value / brl.value;
  const fromBras = !!bras?.transferencia;
  const stamp = fromBras ? bras?.updatedAt?.replace(" ", ", ") : formatSourceStamp(fronteira.updatedAt);

  return (
    <HeroCard aria-label="Câmbio de hoje">
      <div className={compact ? "flex flex-col gap-3 p-4" : "flex flex-col gap-4 p-5"}>
        <div className="flex items-center justify-between gap-3">
          <span className="flex items-center gap-2 text-sm font-semibold text-white/90">
            <Flag code="BRL" className="size-6 ring-2 ring-white/40" />
            <ArrowRight className="size-4 opacity-80" aria-hidden />
            <Flag code="PYG" className="size-6 ring-2 ring-white/40" />
            <span className="ml-1">Real em guarani</span>
          </span>
          {stamp ? (
            <span data-numeric className="shrink-0 text-xs font-medium text-white/80">
              {stamp}
            </span>
          ) : null}
        </div>

        <div className="flex flex-col gap-1">
          <p className="flex items-baseline gap-2">
            <span data-numeric className={compact ? "text-[2.75rem] leading-none font-extrabold tracking-[-0.04em]" : "text-[3.5rem] leading-none font-extrabold tracking-[-0.04em]"}>
              ₲ {int.format(pygPorReal)}
            </span>
            <span className="text-base font-semibold text-white/85">por R$ 1</span>
          </p>
          <p className="text-sm text-white/85">
            {fromBras ? (
              <>
                Brás Câmbio, por transferência
                {bras?.retirada ? <> · retirada {formatPYG(bras.retirada)}</> : null}
              </>
            ) : (
              `Calculado pelo dólar (${fronteira.source})`
            )}
          </p>
        </div>

        <HeroInset className="grid grid-cols-3 divide-x divide-white/15">
          <MiniRate flags={["USD", "BRL"]} label="Dólar" value={formatBRL(brl.value)} rate={brl} />
          <MiniRate flags={["USD", "PYG"]} label="Dólar em ₲" value={formatPYG(pyg.value)} rate={pyg} />
          {ars ? (
            <MiniRate flags={["BRL", "ARS"]} label="R$ 1 em peso" value={formatARS(ars.value / brl.value)} />
          ) : (
            <MiniRate flags={["PYG", "BRL"]} label="₲ 100 mil" value={formatBRL(100_000 / pygPorReal)} />
          )}
        </HeroInset>
      </div>
    </HeroCard>
  );
}
