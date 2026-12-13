import Link from "next/link";
import { ChevronRight, Video } from "lucide-react";

import { SectionHeading } from "@/components/brand/section-heading";
import { CambioSourceNote, CambioTiles } from "@/components/fronteira/cambio-tiles";
import { getCambio } from "@/lib/fronteira/cambio";

/** Bloco da home: câmbio do dia + botão para a câmera da Ponte da Amizade. */
export async function FronteiraCard({ base }: { base: string }) {
  const cambio = await getCambio();
  const hasRates = !!cambio.fronteira;

  return (
    <section className="flex flex-col gap-3" aria-label="Câmbio e ponte">
      <SectionHeading title="Câmbio e ponte" href={`${base}/fronteira`} linkLabel="Ver mais" />
      <div className="surface squircle flex flex-col gap-3 rounded-3xl p-3">
        {hasRates ? (
          <>
            <CambioTiles cambio={cambio} />
            <CambioSourceNote cambio={cambio} className="px-1" />
          </>
        ) : (
          <p className="text-muted-foreground px-1 py-2 text-sm">
            A cotação não carregou agora. Tente de novo daqui a pouco.
          </p>
        )}
        <Link
          href={`${base}/fronteira#ponte`}
          className="bg-secondary text-secondary-foreground hover:bg-secondary/80 focus-visible:ring-ring/40 flex min-h-12 items-center gap-3 rounded-2xl px-3 py-2 transition-colors outline-none focus-visible:ring-[3px]"
        >
          <span className="bg-primary text-primary-foreground grid size-9 shrink-0 place-items-center rounded-xl">
            <Video className="size-[1.1rem]" aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-bold">Ver a Ponte da Amizade ao vivo</span>
            <span className="text-secondary-foreground/80 block truncate text-xs">Confira o trânsito antes de atravessar</span>
          </span>
          <ChevronRight className="size-5 shrink-0 opacity-70" aria-hidden />
        </Link>
      </div>
    </section>
  );
}
