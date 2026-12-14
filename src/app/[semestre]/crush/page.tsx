import type { Metadata } from "next";
import { Heart, ShieldCheck } from "lucide-react";

import { PageHeader } from "@/components/brand/page-header";
import { PageTransition } from "@/components/brand/page-transition";
import { SectionHeading } from "@/components/brand/section-heading";
import { EmptyState } from "@/components/common/empty-state";
import { CrushBrowser, type CrushCandidate } from "@/components/crush/crush-browser";
import { CrushJoin, CrushSettings, type Intent } from "@/components/crush/crush-client";
import { CrushHero, CrushMatches, DAILY_POKES } from "@/components/crush/crush-sections";
import { getCurrentProfile } from "@/lib/auth/guards";
import { isRelationshipStatus, type RelationshipVisibility } from "@/lib/relationship";
import { signedAvatarUrls } from "@/lib/storage";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Crush secreto" };

const NEW_FOR_MS = 3 * 24 * 60 * 60 * 1000;

export default async function CrushPage({ params }: PageProps<"/[semestre]/crush">) {
  const { semestre } = await params;
  const me = (await getCurrentProfile())!;
  const supabase = await createClient();

  const [{ data: eligible }, { data: mine }, { data: rel }] = await Promise.all([
    supabase.rpc("crush_eligible"),
    supabase.from("crush_profiles").select("intent, suspended_at").eq("student_id", me.id).maybeSingle(),
    supabase.from("relationship_status").select("status, visibility").eq("student_id", me.id).maybeSingle(),
  ]);
  const myStatus = isRelationshipStatus(rel?.status) ? rel.status : "";
  const myVisibility: RelationshipVisibility = rel?.visibility === "turma" ? "turma" : "crush";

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
          <CrushJoin status={myStatus} visibility={myVisibility} />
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
          <CrushSettings intent={mine.intent as Intent} status={myStatus} visibility={myVisibility} />
        </div>
      </PageTransition>
    );
  }

  const [{ data: candidates }, { data: matches }, { data: admirers }, { data: pokesLeft }] = await Promise.all([
    supabase.rpc("crush_candidates"),
    supabase.rpc("crush_matches"),
    supabase.rpc("crush_secret_admirers"),
    supabase.rpc("crush_pokes_left"),
  ]);
  const matched = matches ?? [];
  const matchedIds = new Set(matched.map((m) => m.student_id));
  const raw = (candidates ?? []).filter((p) => !matchedIds.has(p.student_id));
  const avatars = await signedAvatarUrls([...raw.map((p) => p.avatar_path), ...matched.map((m) => m.avatar_path), me.avatar_path]);
  const now = new Date().getTime();
  const people: CrushCandidate[] = raw.map((p) => ({
    id: p.student_id,
    name: p.name,
    avatarUrl: p.avatar_path ? (avatars[p.avatar_path] ?? null) : null,
    intent: p.intent as Intent,
    poked: p.poked,
    bio: p.bio ?? null,
    interests: p.interests ?? [],
    relationship: p.relationship ?? null,
    isNew: !p.poked && now - new Date(p.joined_at).getTime() < NEW_FOR_MS,
  }));
  const count = admirers ?? 0;
  const left = pokesLeft ?? DAILY_POKES;
  const myName = me.display_name?.trim() || me.full_name;

  return (
    <PageTransition>
      <div className="flex flex-col gap-6">
        {header}

        <CrushHero left={left} admirers={count} />

        <CrushMatches
          semestre={semestre}
          matches={matched.map((m) => ({
            id: m.student_id,
            name: m.name,
            avatarUrl: m.avatar_path ? (avatars[m.avatar_path] ?? null) : null,
            instagram: m.instagram,
          }))}
        />

        <section className="flex flex-col gap-3">
          <SectionHeading title={`Quem também entrou (${people.length})`} />
          {people.length ? (
            <CrushBrowser people={people} pokesLeft={left} me={{ name: myName, avatarUrl: me.avatar_path ? (avatars[me.avatar_path] ?? null) : null, interests: me.interests }} />
          ) : (
            <EmptyState
              icon={<Heart aria-hidden />}
              title="Ainda está vazio por aqui"
              description="Quando mais gente da turma entrar, aparece aqui. Ninguém de fora sabe que você entrou."
            />
          )}
        </section>

        <CrushSettings intent={mine.intent as Intent} status={myStatus} visibility={myVisibility} />
      </div>
    </PageTransition>
  );
}
