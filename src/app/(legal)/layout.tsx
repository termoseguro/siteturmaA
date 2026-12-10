import type { Viewport } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export const viewport: Viewport = { viewportFit: "cover" };

/** Páginas públicas de política de privacidade e termos de uso, como uma folha do álbum. */
export default function LegalLayout({ children }: LayoutProps<"/">) {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-5 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))]">
      <Link
        href="/login"
        className="text-muted-foreground hover:text-foreground -ml-3 mb-4 inline-flex min-h-11 items-center gap-1.5 rounded-md px-3 text-sm"
      >
        <ArrowLeft className="size-4" aria-hidden /> Voltar para o portal
      </Link>
      <article
        className={[
          "surface rounded-sm px-6 py-8 text-[0.95rem] leading-relaxed sm:px-10",
          "space-y-4 [&_p]:text-pretty",
          "[&_h1]:font-display [&_h1]:text-3xl [&_h1]:leading-tight [&_h1]:text-balance",
          "[&_h2]:mt-8 [&_h2]:font-display [&_h2]:text-xl [&_h2]:text-balance",
          "[&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-5 [&_li]:marker:text-primary [&_li]:text-pretty",
        ].join(" ")}
      >
        {children}
      </article>
    </main>
  );
}
