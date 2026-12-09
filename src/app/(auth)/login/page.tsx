import type { Metadata } from "next";
import Link from "next/link";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { publicEnv } from "@/lib/env";
import { signInWithGoogle } from "@/server/actions/auth";
import { SubmitButton } from "@/components/forms/submit-button";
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

  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 items-center p-6">
      <Card className="w-full">
        <CardHeader>
          <CardTitle className="text-xl">{publicEnv.NEXT_PUBLIC_APP_NAME}</CardTitle>
          <CardDescription>Entre para ver avisos, agenda e o carômetro da turma.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {error ? (
            <p role="alert" className="bg-destructive/10 text-destructive rounded-md px-3 py-2 text-sm">
              {error}
            </p>
          ) : null}

          <form action={signInWithGoogle}>
            <input type="hidden" name="next" value={next} />
            <SubmitButton variant="outline" size="lg" className="w-full" pendingText="Abrindo o Google...">
              <GoogleIcon /> Entrar com Google
            </SubmitButton>
          </form>

          <div className="flex items-center gap-3">
            <Separator className="flex-1" />
            <span className="text-muted-foreground text-xs">ou receba um código</span>
            <Separator className="flex-1" />
          </div>

          <EmailCodeForm next={next} />

          <p className="text-muted-foreground text-center text-xs">
            Ao entrar, você concorda com os{" "}
            <Link href="/termos" className="underline">
              termos de uso
            </Link>{" "}
            e a{" "}
            <Link href="/privacidade" className="underline">
              política de privacidade
            </Link>
            .
          </p>
        </CardContent>
      </Card>
    </main>
  );
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="size-4">
      <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.2 1.3-1.6 3.8-5.5 3.8-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.4 14.6 2.4 12 2.4 6.7 2.4 2.4 6.7 2.4 12s4.3 9.6 9.6 9.6c5.5 0 9.2-3.9 9.2-9.4 0-.6-.1-1.1-.2-1.6H12z" />
    </svg>
  );
}
