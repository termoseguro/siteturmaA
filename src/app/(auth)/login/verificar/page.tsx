import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { ChevronLeft, MailCheck } from "lucide-react";

import { VerifyCodeForm } from "./verify-code-form";

export const metadata: Metadata = { title: "Digite o código" };

/** Mesmo cookie httpOnly que `requestEmailCode` grava (só lemos para mostrar o endereço). */
const OTP_EMAIL_COOKIE = "otp_email";

export default async function VerifyPage({ searchParams }: PageProps<"/login/verificar">) {
  const params = await searchParams;
  const next = typeof params.next === "string" ? params.next : "/";
  const email = (await cookies()).get(OTP_EMAIL_COOKIE)?.value;

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-1 flex-col gap-6 px-5 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <Link
        href="/login"
        className="text-primary hover:bg-primary/8 focus-visible:ring-ring/40 -ml-2 inline-flex min-h-11 w-fit items-center gap-0.5 rounded-full pr-3 pl-1.5 text-[0.95rem] font-semibold transition-colors outline-none focus-visible:ring-[3px]"
      >
        <ChevronLeft className="size-5" aria-hidden /> Voltar
      </Link>

      <header className="flex flex-col gap-3 pt-4">
        <span className="bg-brand shadow-glow squircle grid size-14 place-items-center rounded-[1.1rem] text-white">
          <MailCheck className="size-6" aria-hidden />
        </span>
        <h1 className="text-[2rem] leading-[1.1] font-extrabold tracking-[-0.03em]">Confira seu e-mail</h1>
        <p className="text-muted-foreground text-[0.95rem] text-pretty">
          Mandamos um código de 6 números
          {email ? (
            <>
              {" "}
              para <span className="text-foreground font-semibold break-all">{email}</span>
            </>
          ) : null}
          . Pode levar até um minuto; espie também o spam.
        </p>
      </header>

      <VerifyCodeForm next={next} />

      <Link
        href="/login"
        className="text-primary focus-visible:ring-ring/40 inline-flex min-h-11 items-center justify-center rounded-xl text-center text-sm font-semibold underline-offset-4 outline-none hover:underline focus-visible:ring-[3px]"
      >
        Usar outro e-mail ou pedir um novo código
      </Link>
    </main>
  );
}
