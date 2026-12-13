import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Coins } from "lucide-react";

import { PageHeader } from "@/components/brand/page-header";
import { PageTransition } from "@/components/brand/page-transition";
import { PontePlayer } from "@/components/fronteira/ponte-player";
import { getPonteLive, PONTE_CHANNEL } from "@/lib/fronteira/ponte";

export const metadata: Metadata = { title: "Ponte ao vivo" };

export default async function PontePage({ params }: PageProps<"/[semestre]/ponte">) {
  const { semestre } = await params;
  const live = await getPonteLive();

  return (
    <PageTransition>
      <div className="flex flex-col gap-6">
        <PageHeader title="Ponte ao vivo" description="Veja como está a Ponte da Amizade antes de atravessar." />

        <section aria-label="Câmera ao vivo" className="-mx-4 flex flex-col gap-3 sm:mx-0">
          <div className="px-4 sm:px-0">
            <PontePlayer live={live} />
          </div>
          {live ? (
            <p className="text-muted-foreground flex items-center gap-2 px-5 text-xs sm:px-1">
              <span className="relative flex size-2.5" aria-hidden>
                <span className="bg-destructive absolute inline-flex size-full animate-ping rounded-full opacity-60 motion-reduce:animate-none" />
                <span className="bg-destructive relative inline-flex size-2.5 rounded-full" />
              </span>
              <span>
                <span className="text-foreground font-semibold">Ao vivo</span> · câmera do canal {PONTE_CHANNEL.name}.
                Começa sem som; toque no player para ouvir.
              </span>
            </p>
          ) : null}
        </section>

        <Link
          href={`/${semestre}/cambio`}
          className="surface squircle hover:bg-accent/50 focus-visible:ring-ring/40 flex min-h-16 items-center gap-3 rounded-2xl px-4 py-3 transition-colors outline-none focus-visible:ring-[3px]"
        >
          <span className="bg-success/12 text-success grid size-10 shrink-0 place-items-center rounded-xl">
            <Coins className="size-5" aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-bold">Câmbio de hoje</span>
            <span className="text-muted-foreground block text-sm">Quanto vale o real no Paraguai</span>
          </span>
          <ChevronRight className="text-muted-foreground size-5" aria-hidden />
        </Link>
      </div>
    </PageTransition>
  );
}
