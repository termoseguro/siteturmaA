import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { Tape } from "@/components/brand/paper-card";
import { Stamp } from "@/components/brand/stamp";
import { VerifyCodeForm } from "./verify-code-form";

export const metadata: Metadata = { title: "Digite o código" };

/** Mesmo cookie httpOnly que `requestEmailCode` grava (só lemos para mostrar o endereço). */
const OTP_EMAIL_COOKIE = "otp_email";

export default async function VerifyPage({ searchParams }: PageProps<"/login/verificar">) {
  const params = await searchParams;
  const next = typeof params.next === "string" ? params.next : "/";
  const email = (await cookies()).get(OTP_EMAIL_COOKIE)?.value;

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-1 flex-col gap-8 px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <Link
        href="/login"
        className="text-muted-foreground hover:text-foreground -ml-3 inline-flex min-h-11 w-fit items-center gap-1.5 rounded-md px-3 text-sm"
      >
        <ArrowLeft className="size-4" aria-hidden /> Voltar
      </Link>

      <div className="flex flex-1 flex-col gap-8 sm:flex-none">
        {/* Bilhete colado na página */}
        <div className="surface relative rotate-[-1deg] rounded-sm px-6 pt-8 pb-6">
          <Tape className="left-14 -rotate-6" />
          <Stamp className="absolute top-4 right-4 rotate-6">Correio da turma</Stamp>
          <h1 className="mt-4 font-display text-3xl leading-tight text-balance">Confira seu e-mail</h1>
          <p className="text-muted-foreground mt-2 text-sm text-pretty">
            Mandamos um código de 6 números
            {email ? (
              <>
                {" "}
                para <span className="text-foreground font-medium break-all">{email}</span>
              </>
            ) : null}
            . Pode levar até um minuto; espie também o spam.
          </p>
        </div>

        <VerifyCodeForm next={next} />

        <Link
          href="/login"
          className="text-primary inline-flex min-h-11 items-center justify-center rounded-md text-center text-sm font-medium underline-offset-4 hover:underline"
        >
          Usar outro e-mail ou pedir um novo código
        </Link>
      </div>
    </main>
  );
}
