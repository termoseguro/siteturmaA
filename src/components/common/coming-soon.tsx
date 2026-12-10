import { Sparkles } from "lucide-react";

import { PageHeader } from "@/components/brand/page-header";
import { Badge } from "@/components/ui/badge";

/** Página reservada para um módulo que ainda vai ser implementado. */
export function ComingSoon({ title, module }: { title: string; module: string }) {
  return (
    <section className="flex flex-col gap-6">
      <PageHeader title={title} />
      <div className="surface squircle bg-brand-soft flex flex-col items-center gap-3 rounded-3xl px-6 py-12 text-center">
        <span className="bg-brand shadow-glow squircle grid size-16 place-items-center rounded-[1.25rem] text-white">
          <Sparkles className="size-7" aria-hidden />
        </span>
        <Badge variant="secondary" className="mt-1">
          Em breve
        </Badge>
        <p className="max-w-xs text-xl leading-snug font-bold tracking-[-0.02em] text-balance">
          Esta tela ainda está sendo construída.
        </p>
        <p className="text-muted-foreground text-sm">Chega no {module}.</p>
      </div>
    </section>
  );
}
