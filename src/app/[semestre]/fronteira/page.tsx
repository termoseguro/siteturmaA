import type { Metadata } from "next";
import Link from "next/link";
import { Bus, ExternalLink } from "lucide-react";

import { PageHeader } from "@/components/brand/page-header";
import { PageTransition } from "@/components/brand/page-transition";
import { SectionHeading } from "@/components/brand/section-heading";
import { CambioSourceNote, CambioTiles } from "@/components/fronteira/cambio-tiles";
import { Conversor } from "@/components/fronteira/conversor";
import { PontePlayer } from "@/components/fronteira/ponte-player";
import { List } from "@/components/ui/list";
import { CAMBIO_SOURCES, getCambio } from "@/lib/fronteira/cambio";
import { toFeePreset } from "@/lib/fronteira/fees";
import { formatPYG, formatSourceStamp } from "@/lib/fronteira/format";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Câmbio e ponte" };

/** Linha de fonte da cotação: abre o site em nova aba. */
function SourceRow({ href, title, subtitle }: { href: string; title: string; subtitle: string }) {
  return (
    <li className="not-first:border-t">
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="hover:bg-accent/70 active:bg-accent focus-visible:bg-accent flex min-h-14 items-center gap-3 py-3 pr-4 pl-4 transition-colors outline-none"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-[0.95rem] leading-snug font-semibold">{title}</span>
          <span data-numeric className="text-muted-foreground mt-0.5 block truncate text-[0.8rem]">
            {subtitle}
          </span>
        </span>
        <ExternalLink className="text-muted-foreground size-4 shrink-0" aria-hidden />
        <span className="sr-only">(abre em nova aba)</span>
      </a>
    </li>
  );
}

export default async function FronteiraPage({ params }: PageProps<"/[semestre]/fronteira">) {
  const { semestre } = await params;
  const supabase = await createClient();
  const [cambio, { data: feeRows }] = await Promise.all([
    getCambio(),
    supabase.from("fee_presets").select("id, label, amount, currency, note").order("sort_order").order("created_at"),
  ]);
  const { fronteira, bras } = cambio;
  const presets = (feeRows ?? []).map(toFeePreset);

  return (
    <PageTransition>
      <div className="flex flex-col gap-8">
        <PageHeader
          title="Câmbio e ponte"
          description="A cotação do dia na fronteira, uma calculadora com os valores da faculdade e a Ponte da Amizade ao vivo."
        />

        <section className="flex flex-col gap-3" aria-label="Câmbio do dia">
          <SectionHeading title="Câmbio do dia" />
          {fronteira ? (
            <div className="surface squircle flex flex-col gap-3 rounded-3xl p-3">
              <CambioTiles cambio={cambio} />
              <CambioSourceNote cambio={cambio} className="px-1" />
            </div>
          ) : (
            <p className="surface text-muted-foreground rounded-3xl p-4 text-sm">
              A cotação não carregou agora. Tente de novo daqui a pouco ou veja direto nas fontes abaixo.
            </p>
          )}

          <List>
            <SourceRow
              href={CAMBIO_SOURCES.comprasParaguai.url}
              title="Compras Paraguai"
              subtitle={
                fronteira
                  ? `Dólar da fronteira${fronteira.updatedAt ? `, ${formatSourceStamp(fronteira.updatedAt)}` : ""}`
                  : "Histórico do dólar na fronteira"
              }
            />
            <SourceRow
              href={CAMBIO_SOURCES.brasCambio.url}
              title="Brás Câmbio"
              subtitle={
                bras?.transferencia
                  ? [
                      `${formatPYG(bras.transferencia)} por R$ 1 (transferência)`,
                      bras.retirada ? `${formatPYG(bras.retirada)} (retirada)` : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")
                  : "Real para guarani em Ciudad del Este"
              }
            />
          </List>
          <p className="text-muted-foreground px-1 text-xs text-pretty">
            Valores de referência, atualizados a cada 30 minutos. Na casa de câmbio o valor final pode mudar
            (dinheiro, cartão, Pix).
          </p>
        </section>

        {fronteira ? (
          <section id="calculadora" className="flex scroll-mt-20 flex-col gap-3" aria-label="Calculadora">
            <SectionHeading title="Calculadora" />
            <p className="text-muted-foreground -mt-1 px-1 text-sm text-pretty">
              Toque num valor da faculdade ou digite uma conta (ex.: 2.290.000 × 6). Toque no ícone para copiar. A
              tabela completa está em{" "}
              <Link href={`/${semestre}/mensalidades`} className="text-primary font-semibold underline-offset-4 hover:underline">
                Mensalidades
              </Link>
              .
            </p>
            <Conversor
              presets={presets}
              brlPerPygOverride={bras?.transferencia ?? null}
              perUsd={{
                BRL: fronteira.usd.brl.value,
                PYG: fronteira.usd.pyg.value,
                ...(fronteira.usd.ars ? { ARS: fronteira.usd.ars.value } : {}),
              }}
            />
          </section>
        ) : null}

        <section id="ponte" className="flex scroll-mt-20 flex-col gap-3" aria-label="Ponte da Amizade ao vivo">
          <SectionHeading title="Ponte da Amizade ao vivo" icon={<Bus aria-hidden />} />
          <PontePlayer />
        </section>
      </div>
    </PageTransition>
  );
}
