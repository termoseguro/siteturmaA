import type { Viewport } from "next";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";

export const viewport: Viewport = { viewportFit: "cover" };

/** Páginas públicas de política de privacidade e termos de uso: leitura limpa, sem enfeite. */
export default function LegalLayout({ children }: LayoutProps<"/">) {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-5 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(2.5rem,env(safe-area-inset-bottom))]">
      <Link
        href="/login"
        className="text-primary hover:bg-primary/8 focus-visible:ring-ring/40 -ml-2 mb-4 inline-flex min-h-11 items-center gap-0.5 rounded-full pr-3 pl-1.5 text-[0.95rem] font-semibold transition-colors outline-none focus-visible:ring-[3px]"
      >
        <ChevronLeft className="size-5" aria-hidden /> Voltar para o portal
      </Link>
      <article
        className={[
          "max-w-[68ch] text-[1rem] leading-relaxed",
          "space-y-4 [&_p]:text-pretty",
          "[&_h1]:pb-2 [&_h1]:text-[2rem] [&_h1]:leading-[1.1] [&_h1]:font-extrabold [&_h1]:tracking-[-0.03em] [&_h1]:text-balance",
          "[&_h2]:pt-6 [&_h2]:text-xl [&_h2]:font-bold [&_h2]:tracking-[-0.02em] [&_h2]:text-balance",
          "[&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-5 [&_li]:text-pretty [&_li]:marker:text-primary",
          "[&_a]:text-primary [&_a]:underline [&_a]:underline-offset-2",
        ].join(" ")}
      >
        {children}
      </article>
    </main>
  );
}
