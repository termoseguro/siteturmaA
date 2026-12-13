import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";

import { HomeLayoutEditor } from "@/components/home/home-layout-editor";
import { requireStudent } from "@/lib/auth/guards";
import { normalizeHomeLayout } from "@/lib/home-layout";

export const metadata: Metadata = { title: "Personalizar início" };
export const viewport: Viewport = { viewportFit: "cover" };

export default async function PersonalizarInicioPage() {
  const profile = await requireStudent();
  const layout = normalizeHomeLayout(profile.home_layout);

  return (
    <main className="mx-auto w-full max-w-lg flex-1 px-5 pt-[max(0.75rem,env(safe-area-inset-top))]">
      <Link
        href="/"
        className="text-primary hover:bg-primary/8 focus-visible:ring-ring/40 -ml-2 inline-flex min-h-11 items-center gap-0.5 rounded-full pr-3 pl-1.5 text-[0.95rem] font-semibold transition-colors outline-none focus-visible:ring-[3px]"
      >
        <ChevronLeft className="size-5" aria-hidden /> Início
      </Link>
      <h1 className="pt-3 text-[2rem] leading-[1.1] font-extrabold tracking-[-0.03em]">Seu início, do seu jeito</h1>
      <p className="text-muted-foreground pt-1.5 pb-6 text-[0.95rem] text-pretty">
        Escolha o que aparece quando você abre o portal. Só muda para você.
      </p>
      <HomeLayoutEditor initial={layout} />
    </main>
  );
}
