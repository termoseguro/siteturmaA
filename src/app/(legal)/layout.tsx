import Link from "next/link";

/** Páginas públicas de política de privacidade e termos de uso. */
export default function LegalLayout({ children }: LayoutProps<"/">) {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 p-6">
      <article className="space-y-4 text-sm leading-relaxed [&_h1]:text-2xl [&_h1]:font-semibold [&_h2]:mt-6 [&_h2]:text-base [&_h2]:font-semibold [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5">
        {children}
      </article>
      <p className="text-muted-foreground mt-10 text-xs">
        <Link href="/login" className="underline">
          Voltar para o portal
        </Link>
      </p>
    </main>
  );
}
