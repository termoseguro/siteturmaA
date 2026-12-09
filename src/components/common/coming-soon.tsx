import { PageHeader } from "@/components/brand/page-header";
import { PaperCard } from "@/components/brand/paper-card";
import { Handwritten } from "@/components/brand/handwritten";
import { Stamp } from "@/components/brand/stamp";

/** Página reservada para um módulo que ainda vai ser implementado. */
export function ComingSoon({ title, module }: { title: string; module: string }) {
  return (
    <section className="flex flex-col gap-6">
      <PageHeader title={title} />
      <PaperCard tape tilt="left" className="ruled mx-1 mt-2 flex flex-col items-start gap-3 px-6 pt-8 pb-7">
        <Stamp tone="highlight" tilt="left">
          Em breve
        </Stamp>
        <p className="font-display text-2xl leading-snug font-semibold text-balance">
          Esta página do anuário ainda está sendo escrita.
        </p>
        <p className="text-muted-foreground text-sm">Chega no {module}.</p>
        <Handwritten className="self-end pt-1">— o delegado</Handwritten>
      </PaperCard>
    </section>
  );
}
