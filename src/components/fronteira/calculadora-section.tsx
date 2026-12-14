import { SectionHeading } from "@/components/brand/section-heading";
import { Conversor } from "@/components/fronteira/conversor";
import type { Cambio } from "@/lib/fronteira/cambio";
import type { FeePreset } from "@/lib/fronteira/fees";

/**
 * Calculadora com conversor, a mesma nas telas de câmbio e de mensalidade.
 * Fica em `#calculadora` para os links irem direto nela.
 */
export function CalculadoraSection({
  cambio,
  presets,
  title = "Calculadora",
}: {
  cambio: Cambio;
  presets: FeePreset[];
  title?: string;
}) {
  const { fronteira, bras } = cambio;
  return (
    <section id="calculadora" className="flex scroll-mt-20 flex-col gap-3" aria-label={title}>
      <SectionHeading title={title} />
      {fronteira ? (
        <Conversor
          presets={presets}
          brlPerPygOverride={bras?.transferencia ?? null}
          perUsd={{
            BRL: fronteira.usd.brl.value,
            PYG: fronteira.usd.pyg.value,
            ...(fronteira.usd.ars ? { ARS: fronteira.usd.ars.value } : {}),
          }}
        />
      ) : (
        <p className="surface text-muted-foreground rounded-3xl px-4 py-3 text-sm">
          A calculadora precisa do câmbio de hoje, que não carregou agora. Tente de novo em alguns minutos.
        </p>
      )}
    </section>
  );
}
