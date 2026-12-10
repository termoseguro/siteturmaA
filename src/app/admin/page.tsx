import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, Cake, Camera, Car, Layers, NotebookPen } from "lucide-react";

import { BarList, type Bar } from "@/components/admin/bar-list";
import { StudentList } from "@/components/admin/student-list";
import { STUDENT_ROW_SELECT_NO_CONTACT, toStudentRows } from "@/components/admin/student-rows";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { CITIES } from "@/lib/cities";
import { formatDateTime } from "@/lib/dates";
import { APP_TIMEZONE } from "@/lib/env";
import { PHONE_COUNTRIES } from "@/lib/phone";
import { getActiveSemester } from "@/lib/semesters";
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
  const cities: Bar[] = CITIES.map((c) => ({ label: c.label, value: cityCount.get(c.value) ?? 0 }))
    .filter((b) => b.value > 0)
    .sort((a, b) => b.value - a.value);
  const noCity = cityCount.get("") ?? 0;
  if (noCity) cities.push({ label: "Não informada", value: noCity, muted: true });

  // Telefones por país (pelo prefixo E.164).
  const phoneBars: Bar[] = PHONE_COUNTRIES.map((c) => ({
    label: `${c.flag} ${c.name} (${c.dial})`,
    value: approved.filter((s) => priv(s)?.phone_e164?.startsWith(c.dial)).length,
  }));
  const withPhone = approved.filter((s) => priv(s)?.phone_e164).length;
  const otherPhones = withPhone - phoneBars.reduce((n, b) => n + b.value, 0);
  if (otherPhones > 0) phoneBars.push({ label: "🌐 Outros países", value: otherPhones });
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
    <div className="flex flex-col gap-6">
      {/* Abertura: o número da turma e quem está na porta */}
      <section className="grid gap-4 md:grid-cols-[1fr_1.2fr]">
        <div className="flex flex-col justify-between gap-4 py-1">
          <div>
            <p className="text-muted-foreground text-xs font-medium tracking-[0.14em] uppercase">Nossa turma</p>
            <p className="mt-1 flex items-baseline gap-3">
              <span className="font-display text-6xl leading-none font-semibold tabular-nums">{o.approvedCount}</span>
              <span className="text-muted-foreground text-lg leading-tight">
                {o.approvedCount === 1 ? "colega aprovado" : "colegas aprovados"}
              </span>
            </p>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <MiniStat icon={<Car aria-hidden />} label="querem carona" value={o.carpool} />
            <MiniStat icon={<Camera aria-hidden />} label="sem foto" value={o.noPhoto} attention={o.noPhoto > 0} />
            <MiniStat
              icon={<Layers aria-hidden />}
              label={semester ? "sem grupo" : "sem semestre"}
              value={semester ? o.noGroup : 0}
              attention={o.noGroup > 0}
              href="/admin/alunos?status=approved"
            />
          </div>
        </div>

        <Card className={cn("gap-3 py-4", pending > 0 && "border-primary/40")}>
          <CardHeader className="flex-row items-center justify-between gap-2 px-4">
            <div>
              <p className="text-muted-foreground text-xs font-medium tracking-[0.14em] uppercase">Na porta da sala</p>
              <p className="font-display text-lg font-semibold">
                {pending === 0
                  ? "Nenhum cadastro pendente"
                  : `${pending} ${pending === 1 ? "cadastro esperando" : "cadastros esperando"}`}
              </p>
            </div>
            {pending > 0 ? (
              <Link
                href="/admin/alunos?status=pending"
                className="text-primary inline-flex shrink-0 items-center gap-1 text-sm font-medium hover:underline"
              >
                Revisar todos <ArrowRight className="size-4" aria-hidden />
              </Link>
            ) : null}
          </CardHeader>
          <CardContent className="px-4">
            <StudentList rows={pendingRows} filter="pending" variant="compact" />
          </CardContent>
        </Card>
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        <Section eyebrow="Fronteira" title="De onde vem a turma">
          {o.cities.length ? (
            <BarList bars={o.cities} total={o.approvedCount} />
          ) : (
            <Empty>Ninguém informou a cidade ainda.</Empty>
          )}
        </Section>

        <Section eyebrow="WhatsApp" title="Números por país">
          {o.approvedCount ? <BarList bars={o.phoneBars} total={o.approvedCount} /> : <Empty>Sem alunos aprovados.</Empty>}
        </Section>

        <Section
          eyebrow={semester ? semester.label : "Semestre"}
          title="Grupos práticos"
          action={
            <Link href="/admin/semestres" className="text-primary text-sm hover:underline">
              Organizar
            </Link>
          }
        >
          {!semester ? (
            <Empty>Ative um semestre para acompanhar os grupos.</Empty>
          ) : (groups ?? []).length === 0 ? (
            <Empty>
              Nenhum grupo definido.{" "}
              <Link href="/admin/semestres" className="text-primary underline-offset-4 hover:underline">
                Criar grupos
              </Link>
            </Empty>
          ) : (
            <BarList bars={o.groupBars} total={o.approvedCount} />
          )}
        </Section>

        <Section eyebrow={`Mês de ${monthName}`} title="Aniversariantes" icon={<Cake aria-hidden />}>
          {o.birthdays.length === 0 ? (
            <Empty>Nenhum aniversário em {monthName}.</Empty>
          ) : (
            <ul className="flex flex-col gap-2">
              {o.birthdays.map((b) => {
                const isToday = b.day === o.today.day;
                const past = b.day < o.today.day;
                return (
                  <li key={b.id} className={cn("flex items-center gap-3", past && "opacity-60")}>
                    <span
                      className={cn(
                        "flex w-11 shrink-0 flex-col items-center rounded-md border py-0.5 leading-none",
                        isToday ? "bg-primary text-primary-foreground border-primary" : "bg-card",
                      )}
                    >
                      <span className="font-display text-lg font-semibold tabular-nums">
                        {String(b.day).padStart(2, "0")}
                      </span>
                      <span className="text-[10px] tracking-wide uppercase opacity-80">{monthName.slice(0, 3)}</span>
                    </span>
                    <span className="min-w-0 flex-1 truncate text-sm">{b.name}</span>
                    {isToday ? <span className="text-primary text-xs font-medium">hoje!</span> : null}
                  </li>
                );
              })}
            </ul>
          )}
        </Section>
      </div>

      <Section eyebrow="Diário da sala" title="Últimas ações" icon={<NotebookPen aria-hidden />}>
        {(log ?? []).length === 0 ? (
          <Empty>Nada registrado ainda.</Empty>
        ) : (
          <ol className="flex flex-col">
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
                <li key={entry.id} className="flex items-baseline gap-3 border-b border-dashed py-2 text-sm last:border-0">
                  <span className="text-muted-foreground w-28 shrink-0 text-xs tabular-nums">
                    {formatDateTime(entry.created_at)}
                  </span>
                  <span className="min-w-0">
                    <span className="font-medium">{who}</span> {ACTION_LABEL[entry.action] ?? entry.action}
                    {target ? <span className="font-medium"> {target}</span> : null}
                    {data.undo === true ? <span className="text-muted-foreground"> (desfeito)</span> : null}
                  </span>
                </li>
              );
            })}
          </ol>
        )}
      </Section>
    </div>
  );
}

function Section({
  eyebrow,
  title,
  icon,
  action,
  children,
}: {
  eyebrow: string;
  title: string;
  icon?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Card className="gap-4">
      <CardHeader className="flex-row items-start justify-between gap-2">
        <div>
          <p className="text-muted-foreground text-xs font-medium tracking-[0.14em] uppercase">{eyebrow}</p>
          <h2 className="mt-0.5 flex items-center gap-2 font-display text-lg font-semibold [&_svg]:size-4">
            {title}
            {icon}
          </h2>
        </div>
        {action}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

function MiniStat({
  icon,
  label,
  value,
  attention,
  href,
}: {
  icon: ReactNode;
  label: string;
  value: number;
  attention?: boolean;
  href?: string;
}) {
  const body = (
    <>
      <span className="text-muted-foreground flex items-center gap-1.5 text-xs [&_svg]:size-3.5">
        {icon}
        {label}
      </span>
      <span className={cn("font-display text-2xl font-semibold tabular-nums", attention && "text-primary")}>{value}</span>
    </>
  );
  const cls = "bg-card flex flex-col-reverse gap-0.5 rounded-lg border px-3 py-2";
  return href ? (
    <Link href={href} className={cn(cls, "hover:bg-accent/60 transition-colors")}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return <p className="text-muted-foreground text-sm">{children}</p>;
}
