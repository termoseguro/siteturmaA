import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { ArrowLeft, Lock, UserRound } from "lucide-react";

import { SubmitButton } from "@/components/forms/submit-button";
import { Tape } from "@/components/brand/paper-card";
import { Polaroid } from "@/components/brand/polaroid";
import { Stamp } from "@/components/brand/stamp";
import { requireStudent } from "@/lib/auth/guards";
import { cityLabel } from "@/lib/cities";
import { publicEnv } from "@/lib/env";
import { formatPhone } from "@/lib/phone";
import { signedAvatarUrls } from "@/lib/storage";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/server/actions/auth";

export const metadata: Metadata = { title: "Minha página" };
export const viewport: Viewport = { viewportFit: "cover" };

/** "2004-03-15" → "15 de março" (sem ano, como a turma vê). */
function birthdayLabel(date: string | null | undefined) {
  if (!date) return null;
  return new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));
}

/** "março de 2026" */
function monthYear(iso: string | null | undefined) {
  if (!iso) return null;
  return new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "America/Sao_Paulo" }).format(new Date(iso));
}

export default async function PerfilPage() {
  const profile = await requireStudent();
  const supabase = await createClient();
  const { data: priv } = await supabase
    .from("student_private")
    .select("phone_e164, email, birth_date")
    .eq("student_id", profile.id)
    .maybeSingle();
  const urls = await signedAvatarUrls([profile.avatar_path]);
  const avatar = profile.avatar_path ? urls[profile.avatar_path] : undefined;

  const caption = profile.display_name || profile.full_name.trim().split(/\s+/)[0];
  const facts = [
    { label: "Mora em", value: cityLabel(profile.city) },
    { label: "Aniversário", value: birthdayLabel(priv?.birth_date) },
    { label: "Na turma desde", value: monthYear(profile.approved_at ?? profile.created_at) },
    profile.carpool ? { label: "Ponte", value: "Topa dividir carona" } : null,
  ].filter((f): f is { label: string; value: string } => Boolean(f?.value));

  return (
    <main className="mx-auto w-full max-w-md flex-1 px-5 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <Link
        href="/"
        className="text-muted-foreground hover:text-foreground -ml-3 mb-4 inline-flex min-h-11 items-center gap-1.5 rounded-md px-3 text-sm"
      >
        <ArrowLeft className="size-4" aria-hidden /> Voltar
      </Link>

      {/* Uma página do anuário */}
      <article className="surface relative overflow-hidden rounded-sm px-6 pt-6 pb-8">
        <p className="text-muted-foreground flex items-center justify-between text-[0.7rem] font-medium tracking-[0.24em] uppercase">
          <span>Anuário</span>
          <span>{publicEnv.NEXT_PUBLIC_APP_NAME}</span>
        </p>

        <div className="relative mx-auto mt-8 w-fit">
          <Polaroid tilt="left" caption={<span className="text-2xl">{caption}</span>} className="w-52 p-3 pb-4">
            {avatar ? (
              // eslint-disable-next-line @next/next/no-img-element -- URL assinada temporária
              <img src={avatar} alt={`Foto de ${profile.full_name}`} className="size-full object-cover" />
            ) : (
              <span className="text-muted-foreground flex size-full items-center justify-center">
                <UserRound className="size-16 opacity-40" strokeWidth={1.25} aria-hidden />
              </span>
            )}
          </Polaroid>
          <Tape className="z-10" />
        </div>

        <h1 className="mt-8 text-center font-display text-3xl leading-tight text-balance">{profile.full_name}</h1>

        {profile.role !== "student" || profile.is_tutor ? (
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            {profile.role !== "student" ? <Stamp tilt="left">{profile.role === "delegate" ? "Delegado" : "Admin"}</Stamp> : null}
            {profile.is_tutor ? <Stamp tone="highlight" tilt="right">Monitor(a)</Stamp> : null}
          </div>
        ) : null}

        {facts.length ? (
          <dl className="mt-8 grid grid-cols-2 gap-x-4 gap-y-5">
            {facts.map((f) => (
              <div key={f.label} className="flex flex-col gap-0.5">
                <dt className="text-muted-foreground text-xs">{f.label}</dt>
                <dd className="font-display text-lg leading-snug first-letter:uppercase">{f.value}</dd>
              </div>
            ))}
          </dl>
        ) : null}

        <section aria-labelledby="contato" className="mt-8 border-t border-dashed pt-6">
          <h2 id="contato" className="flex items-center gap-2 font-display text-lg">
            Seu contato
            {profile.hide_contact ? (
              <Stamp tone="muted" className="ml-auto">
                <Lock className="size-3" aria-hidden /> Oculto
              </Stamp>
            ) : null}
          </h2>
          <dl className="mt-3 flex flex-col gap-2 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">WhatsApp</dt>
              <dd className="tabular-nums">{formatPhone(priv?.phone_e164) || "—"}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">E-mail</dt>
              <dd className="min-w-0 truncate">{priv?.email || "—"}</dd>
            </div>
          </dl>
          <p className="text-muted-foreground mt-3 text-xs text-pretty">
            {profile.hide_contact
              ? "Seu telefone e e-mail estão escondidos dos colegas. O delegado continua vendo."
              : "Colegas aprovados veem seu telefone e e-mail no carômetro."}{" "}
            A edição da página chega junto com o carômetro.
          </p>
        </section>
      </article>

      <form action={signOut} className="mt-6">
        <SubmitButton variant="outline" className="h-11 w-full" pendingText="Saindo...">
          Sair
        </SubmitButton>
      </form>
    </main>
  );
}
