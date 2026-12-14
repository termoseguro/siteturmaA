import Link from "next/link";
import { ChevronRight, Video } from "lucide-react";

import { SectionHeading } from "@/components/brand/section-heading";
import { CambioHero } from "@/components/fronteira/cambio-hero";
import { getCambio } from "@/lib/fronteira/cambio";
import { formatMinutes, getPonteInfo } from "@/lib/fronteira/ponte";

/** Bloco da home: o câmbio do dia em destaque + atalho discreto para a ponte. */
export async function FronteiraCard({ base }: { base: string }) {
  const [cambio, ponte] = await Promise.all([getCambio(), getPonteInfo()]);
  const t = ponte.travessia;
  const travessia = t
    ? [t.ida != null ? `Ida ${formatMinutes(t.ida)}` : null, t.volta != null ? `volta ${formatMinutes(t.volta)}` : null]
        .filter(Boolean)
        .join(" · ")
    : null;

  return (
    <section className="flex flex-col gap-3" aria-label="Câmbio do dia">
      <SectionHeading title="Câmbio do dia" href={`${base}/cambio`} linkLabel="Calcular" />
      {cambio.fronteira ? (
        <Link
          href={`${base}/cambio`}
          className="pressable focus-visible:ring-ring/40 block rounded-3xl outline-none focus-visible:ring-[3px]"
          aria-label="Abrir câmbio e calculadora"
        >
          <CambioHero cambio={cambio} compact />
        </Link>
      ) : (
        <p className="surface text-muted-foreground rounded-3xl px-4 py-3 text-sm">
          A cotação não carregou agora. Tente de novo daqui a pouco.
        </p>
      )}
      <Link
        href={`${base}/ponte`}
        className="surface pressable focus-visible:ring-ring/40 flex min-h-12 items-center gap-3 rounded-2xl px-3 py-2 outline-none focus-visible:ring-[3px]"
      >
        <span className="relative grid size-9 shrink-0 place-items-center rounded-xl bg-destructive/10 text-destructive">
          <Video className="size-[1.1rem]" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-bold">Ponte da Amizade ao vivo</span>
          <span data-numeric className="text-muted-foreground block truncate text-xs">
            {travessia ? `Travessia agora: ${travessia}` : "Câmera e tempo de travessia"}
          </span>
        </span>
        <ChevronRight className="text-muted-foreground size-5 shrink-0" aria-hidden />
      </Link>
    </section>
  );
}
