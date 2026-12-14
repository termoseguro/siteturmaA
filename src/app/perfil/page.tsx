import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Cake, Car, ChevronLeft, CircleCheck, EyeOff, LayoutGrid, Mail, MapPin, Pencil, Phone, Sparkles, Users, UsersRound } from "lucide-react";
import type { ReactNode } from "react";

import { cityName } from "@/components/forms/city-select";
import { SubmitButton } from "@/components/forms/submit-button";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ProfileCompletionCard } from "@/components/social/profile-completion-card";
import { SocialDetails } from "@/components/social/social-details";
import { List, ListItem } from "@/components/ui/list";
import { requireStudent } from "@/lib/auth/guards";
import { cityLabel } from "@/lib/cities";
import { formatPhone } from "@/lib/phone";
import { getMyPracticalGroup, needsPracticalGroup } from "@/lib/practical-groups";
import { relationshipLabel } from "@/lib/relationship";
import { profileCompletion } from "@/lib/social";
import { signedAvatarUrls } from "@/lib/storage";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/server/actions/auth";

export const metadata: Metadata = { title: "Meu perfil" };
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

/** Ícone em quadradinho tingido, como nos Ajustes do celular. */
function RowIcon({ children, tone = "bg-secondary text-primary" }: { children: ReactNode; tone?: string }) {
  return (
    <span className={`squircle grid size-8 place-items-center rounded-[0.6rem] [&_svg]:size-4 ${tone}`} aria-hidden>
      {children}
    </span>
  );
}

export default async function PerfilPage({ searchParams }: PageProps<"/perfil">) {
  const params = await searchParams;
  const saved = params.salvo === "1";
  const profile = await requireStudent();
  const supabase = await createClient();
  const [{ data: priv }, practical, { data: rel }] = await Promise.all([
    supabase.from("student_private").select("phone_e164, email, birth_date").eq("student_id", profile.id).maybeSingle(),
    getMyPracticalGroup(profile.id),
    supabase.from("relationship_status").select("status, visibility").eq("student_id", profile.id).maybeSingle(),
  ]);
  const relLabel = relationshipLabel(rel?.status);
  const relationship = relLabel ? (rel?.visibility === "turma" ? relLabel : `${relLabel} · só no Crush`) : null;
  const urls = await signedAvatarUrls([profile.avatar_path]);
  const avatar = profile.avatar_path ? urls[profile.avatar_path] : undefined;

  const nickname = profile.display_name && profile.display_name !== profile.full_name ? profile.display_name : null;
  const city = cityName(cityLabel(profile.city));
  const birthday = birthdayLabel(priv?.birth_date);
  const since = monthYear(profile.approved_at ?? profile.created_at);
  const completion = profileCompletion(profile, { needsGroup: needsPracticalGroup(practical) });

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-7 px-5 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))]">
      <nav className="flex items-center justify-between">
        <Link
          href="/"
          className="text-primary hover:bg-primary/8 focus-visible:ring-ring/40 -ml-2 inline-flex min-h-11 items-center gap-0.5 rounded-full pr-3 pl-1.5 text-[0.95rem] font-semibold transition-colors outline-none focus-visible:ring-[3px]"
        >
          <ChevronLeft className="size-5" aria-hidden /> Início
        </Link>
      </nav>

      {saved ? (
        <p role="status" className="squircle bg-success/12 text-success flex items-center gap-2 rounded-xl px-3.5 py-3 text-sm font-semibold">
          <CircleCheck className="size-4 shrink-0" aria-hidden /> Perfil atualizado.
        </p>
      ) : null}

      {/* Cabeçalho do perfil */}
      <header className="flex flex-col items-center gap-4 text-center">
        <Avatar
          name={profile.display_name || profile.full_name}
          src={avatar}
          size="2xl"
          decorative
          className="shadow-elevated size-32 text-5xl ring-4 ring-background"
        />
        <div className="flex min-w-0 flex-col items-center gap-1">
          <h1 className="text-[1.75rem] leading-[1.15] font-extrabold tracking-[-0.03em] text-balance [overflow-wrap:anywhere]">
            {profile.full_name}
          </h1>
          {nickname ? <p className="text-muted-foreground text-[0.95rem] font-medium">A turma te chama de {nickname}</p> : null}
        </div>
        {profile.role !== "student" || profile.is_tutor ? (
          <div className="flex flex-wrap justify-center gap-2">
            {profile.role !== "student" ? <Badge>{profile.role === "delegate" ? "Delegado" : "Admin"}</Badge> : null}
            {profile.is_tutor ? (
              <Badge variant="secondary">
                <Sparkles aria-hidden /> Monitor(a)
              </Badge>
            ) : null}
          </div>
        ) : null}
      </header>

      <ProfileCompletionCard percent={completion.percent} missing={completion.missing} />

      <SocialDetails
        className="surface squircle rounded-2xl p-5"
        info={{
          bio: profile.bio,
          hometown: profile.hometown,
          instagram: profile.instagram,
          languages: profile.languages,
          canHelp: profile.can_help,
          needsHelp: profile.needs_help,
          interests: profile.interests,
          relationship,
        }}
      />

      <section aria-labelledby="sobre" className="flex flex-col gap-2">
        <h2 id="sobre" className="text-muted-foreground px-4 text-sm font-semibold">
          Sobre você
        </h2>
        <List>
          <ListItem leading={<RowIcon tone="bg-secondary text-primary"><MapPin /></RowIcon>} title="Mora em" trailing={<RowValue>{city || "Não informado"}</RowValue>} />
          <ListItem
            leading={<RowIcon tone="bg-highlight/15 text-highlight"><Cake /></RowIcon>}
            title="Aniversário"
            trailing={<RowValue>{birthday ?? "Não informado"}</RowValue>}
          />
          {practical.groups.length > 0 && practical.enrolled ? (
            <ListItem
              leading={<RowIcon tone="bg-secondary text-primary"><UsersRound /></RowIcon>}
              title="Grupo prático"
              href={practical.current ? undefined : "/perfil/editar#practical_group_id"}
              trailing={<RowValue>{practical.current?.name ?? "Escolher"}</RowValue>}
            />
          ) : null}
          {since ? (
            <ListItem leading={<RowIcon><Users /></RowIcon>} title="Na turma desde" trailing={<RowValue>{since}</RowValue>} />
          ) : null}
          {profile.carpool ? (
            <ListItem
              leading={<RowIcon tone="bg-success/12 text-success"><Car /></RowIcon>}
              title="Carona na ponte"
              trailing={<RowValue>Topa dividir</RowValue>}
            />
          ) : null}
        </List>
      </section>

      <section aria-labelledby="contato" className="flex flex-col gap-2">
        <h2 id="contato" className="text-muted-foreground px-4 text-sm font-semibold">
          Seu contato
        </h2>
        <List>
          <ListItem
            leading={<RowIcon tone="bg-success/12 text-success"><Phone /></RowIcon>}
            title="WhatsApp"
            trailing={<RowValue>{formatPhone(priv?.phone_e164) || "Não informado"}</RowValue>}
          />
          <ListItem
            leading={<RowIcon tone="bg-secondary text-primary"><Mail /></RowIcon>}
            title="E-mail"
            subtitle={priv?.email || "Não informado"}
          />
          <ListItem
            leading={<RowIcon tone="bg-muted text-muted-foreground"><EyeOff /></RowIcon>}
            title="Esconder dos colegas"
            href="/perfil/editar#hide_contact"
            trailing={<RowValue>{profile.hide_contact ? "Ligado" : "Desligado"}</RowValue>}
          />
        </List>
        <p className="text-muted-foreground px-4 text-xs text-pretty">
          {profile.hide_contact
            ? "Seu telefone e e-mail estão escondidos dos colegas. A representação continua vendo."
            : "Colegas aprovados veem seu telefone e e-mail no carômetro."}
        </p>
      </section>

      <List>
        <ListItem
          href="/perfil/inicio"
          leading={<RowIcon tone="bg-highlight/15 text-highlight"><LayoutGrid /></RowIcon>}
          title="Personalizar início"
          subtitle="Escolha os blocos e atalhos da sua home"
        />
      </List>

      <div className="flex flex-col gap-2">
        <Button asChild size="lg" className="w-full">
          <Link href="/perfil/editar">
            <Pencil aria-hidden /> Editar perfil
          </Link>
        </Button>
        <form action={signOut}>
          <SubmitButton variant="ghost" size="lg" className="text-destructive hover:text-destructive w-full" pendingText="Saindo...">
            Sair da conta
          </SubmitButton>
        </form>
      </div>
    </main>
  );
}

function RowValue({ children }: { children: ReactNode }) {
  return <span className="text-muted-foreground text-[0.95rem] tabular-nums first-letter:uppercase">{children}</span>;
}
