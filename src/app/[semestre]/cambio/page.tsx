import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Receipt, Video } from "lucide-react";

import { PageHeader } from "@/components/brand/page-header";
import { PageTransition } from "@/components/brand/page-transition";
import { CambioHero } from "@/components/fronteira/cambio-hero";
import { CalculadoraSection } from "@/components/fronteira/calculadora-section";
import { getCambio } from "@/lib/fronteira/cambio";
import { toFeePreset } from "@/lib/fronteira/fees";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Câmbio" };

function NavRow({ href, icon, tone, title, subtitle }: { href: string; icon: React.ReactNode; tone: string; title: string; subtitle: string }) {
  return (
    <Link
      href={href}
      className="surface squircle hover:bg-accent/50 focus-visible:ring-ring/40 flex min-h-16 items-center gap-3 rounded-2xl px-4 py-3 transition-colors outline-none focus-visible:ring-[3px]"
    >
      <span className={`grid size-10 shrink-0 place-items-center rounded-xl [&_svg]:size-5 ${tone}`}>{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block font-bold">{title}</span>
        <span className="text-muted-foreground block truncate text-sm">{subtitle}</span>
      </span>
      <ChevronRight className="text-muted-foreground size-5 shrink-0" aria-hidden />
    </Link>
  );
}

export default async function CambioPage({ params }: PageProps<"/[semestre]/cambio">) {
  const { semestre } = await params;
  const supabase = await createClient();
  const [cambio, { data: feeRows }] = await Promise.all([
    getCambio(),
    supabase.from("fee_presets").select("id, label, amount, currency, note").order("sort_order").order("created_at"),
  ]);
  const { fronteira } = cambio;
  const presets = (feeRows ?? []).map(toFeePreset);

  return (
    <PageTransition>
      <div className="flex flex-col gap-7">
        <PageHeader title="Câmbio" description="Quanto vale o seu dinheiro hoje na fronteira." />

        {fronteira ? (
          <>
            <CambioHero cambio={cambio} />

            <CalculadoraSection cambio={cambio} presets={presets} title="Quanto dá?" />
          </>
        ) : (
          <div className="surface squircle flex flex-col gap-1 rounded-3xl p-5">
            <p className="font-bold">A cotação não carregou agora</p>
            <p className="text-muted-foreground text-sm">As casas de câmbio não responderam. Tente de novo em alguns minutos.</p>
          </div>
        )}

        <div className="flex flex-col gap-2">
          <NavRow
            href={`/${semestre}/mensalidades`}
            icon={<Receipt aria-hidden />}
            tone="bg-warning/12 text-warning"
            title="Mensalidade e taxas UCP"
            subtitle="A tabela da UCP e as taxas de provas em reais de hoje"
          />
          <NavRow
            href={`/${semestre}/ponte`}
            icon={<Video aria-hidden />}
            tone="bg-destructive/10 text-destructive"
            title="Ponte ao vivo"
            subtitle="Tempo de travessia e câmera ao vivo"
          />
        </div>

        <p className="text-muted-foreground px-1 text-xs text-pretty">
          Valores de referência ({fronteira ? `dólar: ${fronteira.source}` : "dólar indisponível"}
          {cambio.bras ? "; real em guarani: Brás Câmbio" : ""}), atualizados a cada 30 minutos. No balcão o valor pode
          variar (dinheiro, cartão ou Pix).
        </p>
      </div>
    </PageTransition>
  );
}
