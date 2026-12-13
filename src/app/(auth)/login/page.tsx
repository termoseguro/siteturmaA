import type { Metadata } from "next";
import Link from "next/link";

import { HeroCard } from "@/components/brand/hero-card";
import { SubmitButton } from "@/components/forms/submit-button";
import { publicEnv } from "@/lib/env";
import { signInWithGoogle } from "@/server/actions/auth";
import { EmailCodeForm } from "./email-code-form";

export const metadata: Metadata = { title: "Entrar" };

const ERRORS: Record<string, string> = {
  google: "Não foi possível entrar com o Google. Tente de novo.",
  link: "O link expirou ou já foi usado. Entre de novo.",
};

/** Letra do ícone: última palavra do nome do app ("Turma A" → "A"). */
function appLetter(name: string) {
  return (name.trim().split(/\s+/).at(-1)?.[0] ?? "T").toUpperCase();
}

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const params = await searchParams;
  const next = typeof params.next === "string" ? params.next : "/";
  const error = typeof params.erro === "string" ? ERRORS[params.erro] : undefined;
  const appName = publicEnv.NEXT_PUBLIC_APP_NAME;
  const forTeacher = next.startsWith("/professor");

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-1 flex-col gap-8 px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      {/* Marca: cartão em gradiente que ocupa o espaço livre de cima */}
      <HeroCard className="flex min-h-[19rem] flex-1 flex-col justify-between p-7 sm:max-h-[26rem]">
        <span
          aria-hidden
          className="squircle grid size-14 place-items-center rounded-[1.1rem] bg-white/16 text-2xl font-extrabold ring-1 ring-white/25 ring-inset"
        >
          {appLetter(appName)}
        </span>
        <div className="flex flex-col gap-3">
          <h1 className="text-[3.25rem] leading-[0.95] font-extrabold tracking-[-0.04em] [overflow-wrap:anywhere]">
            {appName}
          </h1>
          <p className="max-w-[18rem] text-[1.05rem] leading-snug font-medium text-white/85 text-pretty">
            {forTeacher
              ? "Área do professor: recados e datas de prova direto para a turma."
              : "O app da turma: avisos, provas, horários e colegas num lugar só. Só para alunos da turma."}
          </p>
        </div>
      </HeroCard>

      <section aria-label="Entrar" className="flex flex-col gap-4">
        {error ? (
          <p role="alert" className="squircle bg-destructive/10 text-destructive rounded-xl px-3.5 py-3 text-sm font-medium">
            {error}
          </p>
        ) : null}

        <form action={signInWithGoogle}>
          <input type="hidden" name="next" value={next} />
          <SubmitButton variant="brand" size="lg" className="h-14 w-full text-base" pendingText="Abrindo o Google...">
            <span className="grid size-7 place-items-center rounded-full bg-white">
              <GoogleIcon />
            </span>
            Continuar com Google
          </SubmitButton>
        </form>
        {forTeacher ? null : (
          <p className="text-muted-foreground -mt-1 text-center text-sm text-pretty">
            Primeira vez? Entre com o Google e preencha seu cadastro.
          </p>
        )}

        <EmailCodeForm next={next} />

        <p className="text-muted-foreground px-4 pt-2 text-center text-xs text-pretty">
          Ao entrar, você concorda com os{" "}
          <Link href="/termos" className="text-foreground font-medium underline underline-offset-2">
            termos de uso
          </Link>{" "}
          e a{" "}
          <Link href="/privacidade" className="text-foreground font-medium underline underline-offset-2">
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
    <svg viewBox="0 0 24 24" aria-hidden className="size-[1.1rem]">
      <path fill="#4285F4" d="M21.6 12.23c0-.71-.06-1.4-.18-2.05H12v3.88h5.38a4.6 4.6 0 0 1-2 3.02v2.5h3.24c1.9-1.75 2.98-4.32 2.98-7.35z" />
      <path fill="#34A853" d="M12 22c2.7 0 4.96-.9 6.62-2.42l-3.24-2.5c-.9.6-2.04.95-3.38.95-2.6 0-4.8-1.75-5.59-4.11H3.07v2.58A10 10 0 0 0 12 22z" />
      <path fill="#FBBC05" d="M6.41 13.92a6 6 0 0 1 0-3.84V7.5H3.07a10 10 0 0 0 0 9z" />
      <path fill="#EA4335" d="M12 5.96c1.47 0 2.79.5 3.83 1.5l2.87-2.87A9.6 9.6 0 0 0 12 2a10 10 0 0 0-8.93 5.5l3.34 2.58C7.2 7.71 9.4 5.96 12 5.96z" />
    </svg>
  );
}
