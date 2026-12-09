import Link from "next/link";

import { Handwritten } from "@/components/brand/handwritten";
import { PaperCard } from "@/components/brand/paper-card";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-6 px-safe py-12 pt-[max(3rem,env(safe-area-inset-top))] text-center">
      <PaperCard tape tilt="right" className="flex w-full flex-col items-center gap-3 px-6 pt-10 pb-8">
        <p
          data-numeric
          className="font-display text-primary text-8xl leading-none font-semibold tracking-tight"
          style={{ fontVariationSettings: '"opsz" 144, "SOFT" 100' }}
        >
          404
        </p>
        <h1 className="text-2xl font-semibold">Essa página saiu do anuário</h1>
        <p className="text-muted-foreground">Talvez alguém tenha arrancado a folha. Confira o endereço ou volte para o início.</p>
        <Handwritten className="pt-1">ops!</Handwritten>
      </PaperCard>
      <Button asChild size="lg">
        <Link href="/">Voltar para o início</Link>
      </Button>
    </main>
  );
}
