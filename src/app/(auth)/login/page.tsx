import type { Metadata } from "next";
import Link from "next/link";

import { AlbumCover } from "@/components/auth/album-cover";
import { turmaSince } from "@/components/auth/turma-since";
import { SubmitButton } from "@/components/forms/submit-button";
import { publicEnv } from "@/lib/env";
import { signInWithGoogle } from "@/server/actions/auth";
import { EmailCodeForm } from "./email-code-form";

export const metadata: Metadata = { title: "Entrar" };

const ERRORS: Record<string, string> = {
  google: "Não foi possível entrar com o Google. Tente de novo.",
  link: "O link expirou ou já foi usado. Entre de novo.",
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const params = await searchParams;
  const next = typeof params.next === "string" ? params.next : "/";
  const error = typeof params.erro === "string" ? ERRORS[params.erro] : undefined;
  const since = await turmaSince();

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-1 flex-col gap-10 px-5 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:justify-center">
      <AlbumCover name={publicEnv.NEXT_PUBLIC_APP_NAME} since={since} />

      <section aria-labelledby="abrir-album" className="flex flex-col gap-5">
        <div className="flex flex-col gap-1.5">
          <h2 id="abrir-album" className="font-display text-2xl text-balance">
            Abra o álbum
          </h2>
          <p className="text-muted-foreground text-sm text-pretty">
            Avisos, agenda, aniversários e a cara de todo mundo da turma, num lugar só.
          </p>
        </div>

        {error ? (
          <p role="alert" className="bg-destructive/10 text-destructive rounded-lg px-3 py-2.5 text-sm">
            {error}
          </p>
        ) : null}

        <form action={signInWithGoogle}>
          <input type="hidden" name="next" value={next} />
          <SubmitButton variant="outline" size="lg" className="bg-card h-12 w-full text-base" pendingText="Abrindo o Google...">
            <GoogleIcon /> Entrar com Google
          </SubmitButton>
        </form>

        <div className="flex items-center gap-3" role="presentation">
          <span className="bg-border h-px flex-1" />
          <span className="text-muted-foreground font-display text-sm italic">ou receba um código no e-mail</span>
          <span className="bg-border h-px flex-1" />
        </div>

        <EmailCodeForm next={next} />

        <p className="text-muted-foreground text-center text-xs text-pretty">
          Ao entrar, você concorda com os{" "}
          <Link href="/termos" className="text-foreground underline underline-offset-2">
            termos de uso
          </Link>{" "}
          e a{" "}
          <Link href="/privacidade" className="text-foreground underline underline-offset-2">
            política de privacidade
          </Link>
          .
        </p>
      </section>
    </main>
  );
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="size-5">
      <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.2 1.3-1.6 3.8-5.5 3.8-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.4 14.6 2.4 12 2.4 6.7 2.4 2.4 6.7 2.4 12s4.3 9.6 9.6 9.6c5.5 0 9.2-3.9 9.2-9.4 0-.6-.1-1.1-.2-1.6H12z" />
    </svg>
  );
}
