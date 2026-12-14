import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { Camera, Car, ChevronRight, Layers, UsersRound } from "lucide-react";

import { BarList, type Bar } from "@/components/admin/bar-list";
import { StudentList } from "@/components/admin/student-list";
import { STUDENT_ROW_SELECT_NO_CONTACT, toStudentRows } from "@/components/admin/student-rows";
import { SectionHeading } from "@/components/brand/section-heading";
import { cityName } from "@/components/forms/city-select";
import { Avatar } from "@/components/ui/avatar";
import { List } from "@/components/ui/list";
import { CITIES } from "@/lib/cities";
import { formatDateTime } from "@/lib/dates";
import { APP_TIMEZONE } from "@/lib/env";
import { PHONE_COUNTRIES } from "@/lib/phone";
import { getActiveSemester } from "@/lib/semesters";
import { getCurrentProfile, isAdmin } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Sala do delegado" };

const MONTHS = [
  "janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
];

const ACTION_LABEL: Record<string, string> = {
  "student.approved": "aprovou",
  "student.rejected": "recusou",
  "student.pending": "devolveu para pendentes",
  "student.blocked": "bloqueou",
  "student.group": "trocou o grupo de",
  "group.create": "criou o grupo",
  "group.create_defaults": "criou os grupos padrão",
  "group.rename": "renomeou para",
  "group.delete": "removeu o grupo",
  "group.restore": "restaurou o grupo",
  "invite.create": "gerou o convite",
  "invite.revoke": "revogou um convite",
  "semester.create": "criou um semestre",
  "semester.activate": "ativou um semestre",
};

type OverviewStudent = {
  id: string;
  full_name: string;
  display_name: string | null;
  status: string;
  city: string | null;
  carpool: boolean;
  avatar_path: string | null;
  student_private: { phone_e164: string | null; birth_date: string | null } | { phone_e164: string | null; birth_date: string | null }[] | null;
  semester_members: { semester_id: string; practical_group_id: string | null }[];
};

/** Hoje no fuso da turma (mês 1–12 e dia). Fora do componente: render continua puro. */
function todayInClassTimezone() {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: APP_TIMEZONE, month: "numeric", day: "numeric" }).formatToParts(
    new Date(),
  );
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  return { month: get("month"), day: get("day") };
}

function buildOverview(students: OverviewStudent[], semesterId: string | null, groups: { id: string; name: string }[]) {
  const approved = students.filter((s) => s.status === "approved");
  const priv = (s: OverviewStudent) => (Array.isArray(s.student_private) ? s.student_private[0] : s.student_private);

  // Cidades (na ordem do cadastro), mais "Não informada".
  const cityCount = new Map<string, number>();
  for (const s of approved) cityCount.set(s.city ?? "", (cityCount.get(s.city ?? "") ?? 0) + 1);
  const cities: Bar[] = CITIES.map((c) => ({ label: cityName(c.label), value: cityCount.get(c.value) ?? 0 }))
    .filter((b) => b.value > 0)
    .sort((a, b) => b.value - a.value);
  const noCity = cityCount.get("") ?? 0;
  if (noCity) cities.push({ label: "Não informada", value: noCity, muted: true });

  // Telefones por país (pelo prefixo E.164).
  const phoneBars: Bar[] = PHONE_COUNTRIES.map((c) => ({
    label: `${c.name} (${c.dial})`,
    value: approved.filter((s) => priv(s)?.phone_e164?.startsWith(c.dial)).length,
  }));
  const withPhone = approved.filter((s) => priv(s)?.phone_e164).length;
  const otherPhones = withPhone - phoneBars.reduce((n, b) => n + b.value, 0);
  if (otherPhones > 0) phoneBars.push({ label: "Outros países", value: otherPhones });
  if (approved.length - withPhone > 0) phoneBars.push({ label: "Sem número", value: approved.length - withPhone, muted: true });

  // Grupos práticos no semestre ativo.
  const groupOf = (s: OverviewStudent) =>
    semesterId ? (s.semester_members.find((m) => m.semester_id === semesterId)?.practical_group_id ?? null) : null;
  const noGroup = semesterId ? approved.filter((s) => !groupOf(s)).length : 0;
  const groupBars: Bar[] = groups.map((g) => ({
    label: g.name,
    value: approved.filter((s) => groupOf(s) === g.id).length,
  }));
  if (semesterId) groupBars.push({ label: "Sem grupo", value: noGroup, muted: true, href: "/admin/alunos?status=approved" });

  // Aniversariantes do mês: só dia/mês (nunca o ano nem a idade).
  const today = todayInClassTimezone();
  const birthdays = approved
    .map((s) => {
      const d = priv(s)?.birth_date;
      if (!d) return null;
      const [, m, day] = d.split("-").map(Number);
      return m === today.month ? { id: s.id, name: s.display_name || s.full_name, day } : null;
    })
    .filter((b): b is { id: string; name: string; day: number } => b !== null)
    .sort((a, b) => a.day - b.day);

  return {
    approvedCount: approved.length,
    cities,
    phoneBars,
    groupBars,
    noGroup,
    carpool: approved.filter((s) => s.carpool).length,
    noPhoto: approved.filter((s) => !s.avatar_path).length,
    birthdays,
    today,
  };
}

export default async function AdminHome() {
  const supabase = await createClient();
  const admin = isAdmin(await getCurrentProfile());
  const semester = await getActiveSemester();

  const [{ data: students }, { data: pendingRaw, count: pendingCount }, { data: groups }, { data: log }] =
    await Promise.all([
      supabase
        .from("profiles")
        .select(
          "id, full_name, display_name, status, city, carpool, avatar_path, student_private(phone_e164, birth_date), semester_members(semester_id, practical_group_id)",
        )
        .not("consent_at", "is", null),
      supabase
        .from("profiles")
        // A lista compacta não mostra contato: nada de telefone/e-mail indo para o navegador à toa.
        .select(STUDENT_ROW_SELECT_NO_CONTACT, { count: "exact" })
        .eq("status", "pending")
        .not("consent_at", "is", null)
        .order("created_at")
        .limit(4),
      semester
        ? supabase.from("practical_groups").select("id, name").eq("semester_id", semester.id).order("sort_order")
        : Promise.resolve({ data: [] as { id: string; name: string }[] }),
      supabase
        .from("audit_log")
        .select("id, action, entity, entity_id, data, created_at, profiles(full_name, display_name)")
        .order("created_at", { ascending: false })
        .limit(6),
    ]);

  const o = buildOverview(students ?? [], semester?.id ?? null, groups ?? []);
  const pendingRows = await toStudentRows(pendingRaw ?? [], semester?.id ?? null);
  const names = new Map((students ?? []).map((s) => [s.id, s.display_name || s.full_name]));
  const pending = pendingCount ?? 0;
  const monthName = MONTHS[o.today.month - 1];

  return (
    <div className="flex flex-col gap-8">
      {/* Números da turma */}
      <section aria-label="Resumo da turma" className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat
          icon={<UsersRound />}
          tone="bg-secondary text-primary"
          value={o.approvedCount}
          label={o.approvedCount === 1 ? "colega aprovado" : "colegas aprovados"}
          href="/admin/alunos?status=approved"
        />
        <Stat icon={<Car />} tone="bg-success/12 text-success" value={o.carpool} label="querem carona" />
        <Stat
          icon={<Camera />}
          tone="bg-highlight/15 text-highlight"
          value={o.noPhoto}
          label="sem foto"
          attention={o.noPhoto > 0}
        />
        <Stat
          icon={<Layers />}
          tone="bg-warning/14 text-warning"
          value={semester ? o.noGroup : 0}
          label={semester ? "sem grupo prático" : "sem semestre ativo"}
          attention={o.noGroup > 0}
          href="/admin/alunos?status=approved"
        />
      </section>

      {/* Quem está esperando aprovação */}
      <section aria-label="Cadastros esperando" className="flex flex-col gap-3">
        <SectionHeading
          title={
            pending === 0 ? "Nenhum cadastro esperando" : `${pending} ${pending === 1 ? "cadastro esperando" : "cadastros esperando"}`
          }
          href={pending > 0 ? "/admin/alunos?status=pending" : undefined}
          linkLabel="Revisar todos"
        />
        <StudentList rows={pendingRows} filter="pending" variant="compact" />
      </section>

      <div className="grid gap-x-4 gap-y-8 md:grid-cols-2">
        <Panel title="De onde vem a turma">
          {o.cities.length ? <BarList bars={o.cities} total={o.approvedCount} /> : <Empty>Ninguém informou a cidade ainda.</Empty>}
        </Panel>

        <Panel title="WhatsApp por país">
          {o.approvedCount ? <BarList bars={o.phoneBars} total={o.approvedCount} /> : <Empty>Sem alunos aprovados.</Empty>}
        </Panel>

        <Panel title="Grupos práticos" href={admin ? "/admin/semestres" : undefined} linkLabel="Organizar">
          {!semester ? (
            <Empty>Ative um semestre para acompanhar os grupos.</Empty>
          ) : (groups ?? []).length === 0 ? (
            <Empty>
              Nenhum grupo definido.{" "}
              {admin ? (
                <Link href="/admin/semestres" className="text-primary font-semibold underline-offset-4 hover:underline">
                  Criar grupos
                </Link>
              ) : null}
            </Empty>
          ) : (
            <BarList bars={o.groupBars} total={o.approvedCount} />
          )}
        </Panel>

        <section aria-label="Aniversários do mês" className="flex flex-col gap-3">
          <SectionHeading title={`Aniversários de ${monthName}`} />
          {o.birthdays.length === 0 ? (
            <div className="surface squircle rounded-2xl p-5">
              <Empty>Nenhum aniversário em {monthName}.</Empty>
            </div>
          ) : (
            <List>
              {o.birthdays.map((b) => {
                const isToday = b.day === o.today.day;
                const past = b.day < o.today.day;
                return (
                  <li key={b.id} className={cn("group/li", past && "opacity-60")}>
                    <div className="flex min-h-14 items-center gap-3 pl-4">
                      <span
                        className={cn(
                          "squircle flex w-11 shrink-0 flex-col items-center rounded-xl py-1 leading-none",
                          isToday ? "bg-highlight text-highlight-foreground" : "bg-secondary text-primary",
                        )}
                      >
                        <span className="text-base font-extrabold tabular-nums">{String(b.day).padStart(2, "0")}</span>
                        <span className="text-[0.65rem] font-semibold">{monthName.slice(0, 3)}</span>
                      </span>
                      <span className="flex min-w-0 flex-1 items-center gap-3 self-stretch py-3 pr-4 group-not-first/li:border-t">
                        <span className="min-w-0 flex-1 truncate text-[0.95rem] font-semibold">{b.name}</span>
                        {isToday ? <span className="text-highlight text-sm font-bold">Hoje</span> : null}
                      </span>
                    </div>
                  </li>
                );
              })}
            </List>
          )}
        </section>
      </div>

      <section aria-label="Últimas ações" className="flex flex-col gap-3">
        <SectionHeading title="Últimas ações" />
        {(log ?? []).length === 0 ? (
          <div className="surface squircle rounded-2xl p-5">
            <Empty>Nada registrado ainda.</Empty>
          </div>
        ) : (
          <List>
            {(log ?? []).map((entry) => {
              const data = (entry.data ?? {}) as Record<string, unknown>;
              const who = entry.profiles?.display_name || entry.profiles?.full_name?.split(" ")[0] || "Alguém";
              const target =
                entry.entity === "profile" && entry.entity_id
                  ? names.get(entry.entity_id)
                  : entry.action === "invite.create"
                    ? entry.entity_id
                    : typeof data.name === "string"
                      ? data.name
                      : null;
              return (
                <li key={entry.id} className="group/li">
                  <div className="flex min-h-14 items-center gap-3 pl-4">
                    <Avatar name={who} size="sm" decorative />
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5 self-stretch justify-center py-3 pr-4 group-not-first/li:border-t">
                      <span className="text-[0.95rem] leading-snug text-pretty">
                        <span className="font-semibold">{who}</span> {ACTION_LABEL[entry.action] ?? entry.action}
                        {target ? <span className="font-semibold"> {target}</span> : null}
                        {data.undo === true ? <span className="text-muted-foreground"> (desfeito)</span> : null}
                      </span>
                      <span className="text-muted-foreground text-[0.8rem] tabular-nums">{formatDateTime(entry.created_at)}</span>
                    </span>
                  </div>
                </li>
              );
            })}
          </List>
        )}
      </section>
    </div>
  );
}

function Panel({
  title,
  href,
  linkLabel,
  children,
}: {
  title: string;
  href?: string;
  linkLabel?: string;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3">
      <SectionHeading title={title} href={href} linkLabel={linkLabel} />
      <div className="surface squircle rounded-2xl p-5">{children}</div>
    </section>
  );
}

function Stat({
  icon,
  tone,
  label,
  value,
  attention,
  href,
}: {
  icon: ReactNode;
  tone: string;
  label: string;
  value: number;
  attention?: boolean;
  href?: string;
}) {
  const body = (
    <>
      <span className="flex items-center justify-between">
        <span aria-hidden className={cn("squircle grid size-9 place-items-center rounded-xl [&_svg]:size-[1.1rem]", tone)}>
          {icon}
        </span>
        {href ? <ChevronRight className="text-muted-foreground/60 size-4" aria-hidden /> : null}
      </span>
      <span className="flex flex-col">
        <span className={cn("text-[2rem] leading-none font-extrabold tracking-[-0.03em] tabular-nums", attention && "text-primary")}>
          {value}
        </span>
        <span className="text-muted-foreground mt-1 text-[0.8rem] leading-snug font-medium">{label}</span>
      </span>
    </>
  );
  const cls = "surface squircle flex min-h-32 flex-col justify-between gap-4 rounded-2xl p-4";
  return href ? (
    <Link
      href={href}
      className={cn(cls, "pressable hover:bg-accent/50 focus-visible:ring-ring/40 outline-none focus-visible:ring-[3px]")}
    >
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return <p className="text-muted-foreground text-sm">{children}</p>;
}
