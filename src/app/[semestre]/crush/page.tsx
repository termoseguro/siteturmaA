import type { Metadata } from "next";
import Link from "next/link";
import { AtSign, Heart, ShieldCheck, Sparkles } from "lucide-react";

import { PageHeader } from "@/components/brand/page-header";
import { PageTransition } from "@/components/brand/page-transition";
import { SectionHeading } from "@/components/brand/section-heading";
import { EmptyState } from "@/components/common/empty-state";
import { CrushJoin, CrushPerson, CrushSettings, UnmatchButton, type Intent } from "@/components/crush/crush-client";
import { Avatar } from "@/components/ui/avatar";
import { getCurrentProfile } from "@/lib/auth/guards";
import { signedAvatarUrls } from "@/lib/storage";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Crush secreto" };

export default async function CrushPage({ params }: PageProps<"/[semestre]/crush">) {
  const { semestre } = await params;
  const me = (await getCurrentProfile())!;
  const supabase = await createClient();

  const [{ data: eligible }, { data: mine }] = await Promise.all([
    supabase.rpc("crush_eligible"),
    supabase.from("crush_profiles").select("intent, suspended_at").eq("student_id", me.id).maybeSingle(),
  ]);

  const header = (
    <PageHeader
      title="Crush secreto"
      description="Cutucou e a pessoa também te cutucou? Deu match. Se não for recíproco, ninguém fica sabendo."
    />
  );

  if (!mine && !eligible) {
    return (
      <PageTransition>
        <div className="flex flex-col gap-6">
          {header}
          <EmptyState
            icon={<ShieldCheck aria-hidden />}
            title="Só para maiores de 18"
            description="Usamos a data de nascimento do seu cadastro, que ninguém vê. Se ela estiver errada, fale com a representação."
          />
        </div>
      </PageTransition>
    );
  }

  if (!mine) {
    return (
      <PageTransition>
        <div className="flex flex-col gap-6">
          {header}
          <CrushJoin />
        </div>
      </PageTransition>
    );
  }

  if (mine.suspended_at) {
    return (
      <PageTransition>
        <div className="flex flex-col gap-6">
          {header}
          <EmptyState
            icon={<ShieldCheck aria-hidden />}
            title="Seu acesso está em revisão"
            description="Recebemos denúncias e a representação vai analisar. Enquanto isso você não aparece para ninguém."
          />
          <CrushSettings intent={mine.intent as Intent} />
        </div>
      </PageTransition>
    );
  }

  const [{ data: candidates }, { data: matches }, { data: admirers }] = await Promise.all([
    supabase.rpc("crush_candidates"),
    supabase.rpc("crush_matches"),
    supabase.rpc("crush_secret_admirers"),
  ]);
  const people = candidates ?? [];
  const matched = matches ?? [];
  const matchedIds = new Set(matched.map((m) => m.student_id));
  const avatars = await signedAvatarUrls([...people.map((p) => p.avatar_path), ...matched.map((m) => m.avatar_path)]);
  const toPoke = people.filter((p) => !matchedIds.has(p.student_id));
  const count = admirers ?? 0;

  return (
    <PageTransition>
      <div className="flex flex-col gap-6">
        {header}

        {count > 0 ? (
          <div className="bg-highlight/12 flex items-start gap-3 rounded-2xl px-4 py-3.5">
            <Sparkles className="text-[oklch(0.55_0.19_25)] dark:text-highlight mt-0.5 size-5 shrink-0" aria-hidden />
            <p className="text-sm text-pretty">
              <strong data-numeric>{count}</strong> {count === 1 ? "pessoa te cutucou" : "pessoas te cutucaram"} em segredo. Cutuque quem você curte: se for
              recíproco, vira match.
            </p>
          </div>
        ) : null}

        {matched.length > 0 ? (
          <section className="flex flex-col gap-3">
            <SectionHeading title={`Matches (${matched.length})`} />
            <ul className="flex flex-col gap-2">
              {matched.map((m) => (
                <li key={m.student_id} className="bg-card shadow-card squircle flex items-center gap-3 rounded-3xl border p-3">
                  <Avatar name={m.name} src={m.avatar_path ? avatars[m.avatar_path] : null} size="lg" decorative />
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1.5 truncate font-bold">
                      <Heart className="fill-current text-[oklch(0.58_0.21_15)] dark:text-highlight size-4 shrink-0" aria-hidden /> {m.name}
                    </p>
                    <p className="text-muted-foreground flex flex-wrap gap-x-3 text-xs">
                      {m.instagram ? (
                        <a
                          href={`https://instagram.com/${m.instagram}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-primary inline-flex items-center gap-0.5 font-semibold underline-offset-2 hover:underline"
                        >
                          <AtSign className="size-3" aria-hidden />
                          {m.instagram}
                        </a>
                      ) : null}
                      <Link href={`/${semestre}/carometro`} className="text-primary font-semibold underline-offset-2 hover:underline">
                        Ver no carômetro
                      </Link>
                    </p>
                  </div>
                  <UnmatchButton id={m.student_id} name={m.name} />
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <section className="flex flex-col gap-3">
          <SectionHeading title={`Quem também entrou (${toPoke.length})`} />
          {toPoke.length ? (
            <ul className="flex flex-col gap-2">
              {toPoke.map((p) => (
                <CrushPerson
                  key={p.student_id}
                  id={p.student_id}
                  name={p.name}
                  avatarUrl={p.avatar_path ? (avatars[p.avatar_path] ?? null) : null}
                  intent={p.intent as Intent}
                  poked={p.poked}
                />
              ))}
            </ul>
          ) : (
            <EmptyState
              icon={<Heart aria-hidden />}
              title="Ainda está vazio por aqui"
              description="Quando mais gente da turma entrar, aparece aqui. Ninguém de fora sabe que você entrou."
            />
          )}
        </section>

        <section className="flex flex-col gap-3">
          <SectionHeading title="Suas preferências" />
          <CrushSettings intent={mine.intent as Intent} />
        </section>
      </div>
    </PageTransition>
  );
}
