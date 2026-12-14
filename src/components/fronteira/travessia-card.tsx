import { ArrowRight } from "lucide-react";

import { HeroCard, HeroInset } from "@/components/brand/hero-card";
import { Flag, type FlagCode } from "@/components/fronteira/flag";
import { formatMinutes, type Travessia } from "@/lib/fronteira/ponte";

function Leg({ from, to, label, minutes }: { from: FlagCode; to: FlagCode; label: string; minutes: number | null }) {
  return (
    <div className="flex min-w-0 flex-col gap-2 px-4 py-4">
      <span className="flex items-center gap-1.5 text-sm font-semibold text-white/90">
        <Flag code={from} className="size-5 ring-2 ring-white/40" />
        <ArrowRight className="size-3.5 opacity-80" aria-hidden />
        <Flag code={to} className="size-5 ring-2 ring-white/40" />
        <span className="ml-1">{label}</span>
      </span>
      <span data-numeric className="text-[2.25rem] leading-none font-extrabold tracking-[-0.03em]">
        {minutes == null ? "—" : formatMinutes(minutes)}
      </span>
    </div>
  );
}

/** Tempo de travessia agora (Foz ⇄ Ciudad del Este), em destaque. */
export function TravessiaCard({ travessia }: { travessia: Travessia | null }) {
  return (
    <HeroCard aria-label="Tempo de travessia agora">
      <div className="flex flex-col gap-3 p-5">
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-lg font-bold">Travessia agora</p>
          <p className="shrink-0 text-xs font-medium text-white/80">Foz ⇄ Ciudad del Este</p>
        </div>
        {travessia ? (
          <HeroInset className="grid grid-cols-2 divide-x divide-white/15">
            <Leg from="BRL" to="PYG" label="Ida" minutes={travessia.ida} />
            <Leg from="PYG" to="BRL" label="Volta" minutes={travessia.volta} />
          </HeroInset>
        ) : (
          <HeroInset className="px-4 py-4 text-sm text-white/90">
            O tempo de travessia não carregou agora. Veja a câmera abaixo.
          </HeroInset>
        )}
        <p className="text-xs text-white/80 text-pretty">
          Estimativa do Compras Paraguai, atualizada a cada 5 minutos. Pode mudar com o trânsito e a fiscalização na aduana.
        </p>
      </div>
    </HeroCard>
  );
}
