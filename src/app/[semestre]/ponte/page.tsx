import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Coins } from "lucide-react";

import { PageHeader } from "@/components/brand/page-header";
import { PageTransition } from "@/components/brand/page-transition";
import { SectionHeading } from "@/components/brand/section-heading";
import { PontePlayer } from "@/components/fronteira/ponte-player";
import { TravessiaCard } from "@/components/fronteira/travessia-card";
import { getPonteInfo } from "@/lib/fronteira/ponte";

export const metadata: Metadata = { title: "Ponte ao vivo" };

export default async function PontePage({ params }: PageProps<"/[semestre]/ponte">) {
  const { semestre } = await params;
  const ponte = await getPonteInfo();

  return (
    <PageTransition>
      <div className="flex flex-col gap-6">
        <PageHeader title="Ponte ao vivo" description="Quanto tempo leva para atravessar e a câmera da Ponte da Amizade." />

        <TravessiaCard travessia={ponte.travessia} />

        <section aria-label="Câmera ao vivo" className="flex flex-col gap-3">
          <SectionHeading title="Câmera ao vivo" />
          <PontePlayer src={ponte.cameraUrl} />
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
