"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";

import { publicEnv } from "@/lib/env";
import { fieldErrorsFrom, type ActionState } from "@/lib/forms";
import { createClient } from "@/lib/supabase/server";

/** O e-mail fica num cookie httpOnly entre as duas telas, nunca na URL. */
const OTP_EMAIL_COOKIE = "otp_email";

/** Só aceita caminhos internos em ?next= (evita redirecionar para outro site). */
function safeNext(value: FormDataEntryValue | string | null | undefined): string {
  const next = typeof value === "string" ? value : "";
  return next.startsWith("/") && !next.startsWith("//") ? next : "/";
}

async function siteOrigin(): Promise<string> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "https";
  return host ? `${proto}://${host}` : publicEnv.NEXT_PUBLIC_APP_URL;
}

export async function signInWithGoogle(formData: FormData) {
  const next = safeNext(formData.get("next"));
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${await siteOrigin()}/auth/callback?next=${encodeURIComponent(next)}`,
      queryParams: { prompt: "select_account" },
    },
  });
  if (error || !data.url) redirect(`/login?erro=google`);
  redirect(data.url);
}

const emailSchema = z.object({
  email: z.email("Digite um e-mail válido.").trim().toLowerCase(),
});

export async function requestEmailCode(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = emailSchema.safeParse({ email: formData.get("email") });
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error) };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email: parsed.data.email,
    options: {
      shouldCreateUser: true,
      emailRedirectTo: `${await siteOrigin()}/auth/callback`,
    },
  });
  if (error) {
    const tooMany = error.status === 429 || /rate limit/i.test(error.message);
    return {
      message: tooMany
        ? "Muitos pedidos de código agora. Espere alguns minutos ou entre com o Google."
        : "Não foi possível enviar o código. Tente de novo em instantes.",
    };
  }

  (await cookies()).set(OTP_EMAIL_COOKIE, parsed.data.email, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    maxAge: 60 * 15,
    path: "/",
  });
  redirect(`/login/verificar?next=${encodeURIComponent(safeNext(formData.get("next")))}`);
}

const codeSchema = z.object({
  token: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "O código tem 6 números."),
});

export async function verifyEmailCode(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = codeSchema.safeParse({ token: formData.get("token") });
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error) };

  const cookieStore = await cookies();
  const email = cookieStore.get(OTP_EMAIL_COOKIE)?.value;
  if (!email) return { message: "O tempo para digitar o código acabou. Peça um novo código." };

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ email, token: parsed.data.token, type: "email" });
  if (error) return { fieldErrors: { token: "Código inválido ou expirado." } };

  cookieStore.delete(OTP_EMAIL_COOKIE);
  redirect(safeNext(formData.get("next")));
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
