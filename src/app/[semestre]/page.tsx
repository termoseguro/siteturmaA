import Link from "next/link";
import {
  CalendarClock,
  CalendarDays,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  MapPin,
  Megaphone,
  MessageSquareText,
  ShoppingBag,
  TriangleAlert,
  Users,
} from "lucide-react";

import { HeroCard, HeroInset } from "@/components/brand/hero-card";
import { PageTransition } from "@/components/brand/page-transition";
import { QuickAction, QuickActionGrid } from "@/components/brand/quick-action";
import { SectionHeading } from "@/components/brand/section-heading";
import { EmptyState } from "@/components/common/empty-state";
import { NextMeetingCard } from "@/components/meetings/next-meeting-card";
import { NowNextCard } from "@/components/schedule/now-next";
import { getMyAvatarUrl } from "@/components/layout/my-avatar";
import { BirthdaysWeek, type BirthdayItem } from "@/components/social/birthdays-week";
import { ProfileCompletionCard } from "@/components/social/profile-completion-card";
import { CompleteProfileCard } from "@/components/students/complete-profile-card";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { List, ListItem } from "@/components/ui/list";
import { getCurrentProfile } from "@/lib/auth/guards";
import { formatDate, formatDateTime } from "@/lib/dates";
import { APP_TIMEZONE } from "@/lib/env";
import { getSemesterByCode, type Semester } from "@/lib/semesters";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { signedAvatarUrls } from "@/lib/storage";
import { profileCompletion } from "@/lib/social";
import { cn } from "@/lib/utils";

const EVENT_LABEL: Record<string, string> = {
  prova: "Prova",
  entrega: "Entrega",
  feriado: "Feriado",
  aula_extra: "Aula extra",
  outro: "Evento",
};

/** Cor por tipo de evento: etiqueta (Badge) e o "bloquinho" da data. */
const EVENT_TONE = {
  prova: { badge: "danger", tile: "bg-destructive/10 text-destructive" },
  entrega: { badge: "warning", tile: "bg-warning/12 text-warning" },
  feriado: { badge: "success", tile: "bg-success/10 text-success" },
  aula_extra: { badge: "secondary", tile: "bg-primary/10 text-primary" },
  outro: { badge: "muted", tile: "bg-muted text-muted-foreground" },
} as const;

// ----- Datas no fuso da turma -------------------------------------------------

const DAY_MS = 86_400_000;
const isoDay = new Intl.DateTimeFormat("en-CA", { timeZone: APP_TIMEZONE });
const dayNum = new Intl.DateTimeFormat("pt-BR", { timeZone: APP_TIMEZONE, day: "2-digit" });
const monthShort = new Intl.DateTimeFormat("pt-BR", { timeZone: APP_TIMEZONE, month: "short" });
const plainDate = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", day: "2-digit", month: "short" });
const longToday = new Intl.DateTimeFormat("pt-BR", { timeZone: APP_TIMEZONE, weekday: "long", day: "numeric", month: "long" });
const hourNow = new Intl.DateTimeFormat("en-US", { timeZone: APP_TIMEZONE, hour: "numeric", hourCycle: "h23" });

/** "Bom dia" / "Boa tarde" / "Boa noite" no fuso da turma. */
function greeting(now: Date) {
  const h = Number(hourNow.format(now));
  if (h >= 5 && h < 12) return "Bom dia";
  if (h >= 12 && h < 18) return "Boa tarde";
  return "Boa noite";
}

/** "YYYY-MM-DD" → milissegundos UTC à meia-noite (para contar dias sem fuso). */
function dayValue(ymd: string) {
  const [y, m, d] = ymd.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

const clean = (s: string) => s.replace(".", "");

type SemesterClock =
  | { phase: "before"; days: number }
  | { phase: "running"; days: number; progress: number }
  | { phase: "after" };

/** Onde estamos no semestre: antes, durante (com % e dias restantes) ou depois. */
function semesterClock(semester: Semester, now: Date): SemesterClock {
  const today = dayValue(isoDay.format(now));
  const start = dayValue(semester.starts_on);
  const end = dayValue(semester.ends_on);
  if (today < start) return { phase: "before", days: Math.round((start - today) / DAY_MS) };
  if (today > end) return { phase: "after" };
  const total = Math.max(1, end - start);
  return {
    phase: "running",
    days: Math.round((end - today) / DAY_MS),
    progress: Math.min(1, Math.max(0, (today - start) / total)),
  };
}

function splitLabel(label: string) {
  const [first, ...rest] = label.split(/\s+—\s+/);
  return { title: first, period: rest.join(" — ") };
}

const weekdayDay = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" });

/** Aniversariantes de hoje até daqui a 6 dias, no fuso da turma. */
async function upcomingBirthdays(
  rows: { student_id: string; full_name: string; display_name: string | null; avatar_path: string | null; birthday_day_month: string | null }[],
  now: Date,
  meId: string | null,
): Promise<BirthdayItem[]> {
  const today = dayValue(isoDay.format(now));
  const year = new Date(today).getUTCFullYear();
  const found: (Omit<BirthdayItem, "avatarUrl"> & { avatarPath: string | null })[] = [];
  for (const r of rows) {
    const m = r.birthday_day_month?.match(/^(\d{2})\/(\d{2})$/);
    if (!m) continue;
    const day = Number(m[1]);
    const month = Number(m[2]) - 1;
    let when = Date.UTC(year, month, day);
    if (when < today) when = Date.UTC(year + 1, month, day);
    const inDays = Math.round((when - today) / DAY_MS);
    if (inDays > 6) continue;
    found.push({
      id: r.student_id,
      name: r.display_name?.trim() || r.full_name,
      avatarPath: r.avatar_path,
      inDays,
      label: clean(weekdayDay.format(when)),
      isMe: r.student_id === meId,
    });
  }
  found.sort((a, b) => a.inDays - b.inDays || a.name.localeCompare(b.name, "pt-BR"));
  const urls = await signedAvatarUrls(found.map((f) => f.avatarPath));
  return found.map(({ avatarPath, ...f }) => ({ ...f, avatarUrl: avatarPath ? (urls[avatarPath] ?? null) : null }));
}

export default async function SemesterHome({ params }: PageProps<"/[semestre]">) {
  const { semestre } = await params;
  // O layout já validou o semestre e o login; aqui só buscamos os dados.
  const semester = (await getSemesterByCode(semestre))!;
  const profile = await getCurrentProfile();
  const supabase = await createClient();
  const now = new Date();

  const service = createServiceClient();
  const [{ data: events }, { data: announcements }, { data: groups }, { data: membership }, { data: directory }] = await Promise.all([
    supabase
      .from("calendar_events")
      .select("id, kind, title, starts_at, all_day, location")
      .eq("semester_id", semester.id)
      .is("canceled_at", null)
      .gte("starts_at", now.toISOString())
      .order("starts_at")
      .limit(5),
    supabase
      .from("announcements")
      .select("id, title, is_urgent, is_official, published_at")
      .eq("semester_id", semester.id)
      .eq("status", "published")
      .order("pinned", { ascending: false })
      .order("published_at", { ascending: false })
      .limit(3),
    // Leituras não sensíveis: grupos do semestre e o grupo do próprio aluno.
    service.from("practical_groups").select("id, name").eq("semester_id", semester.id).order("sort_order"),
    profile
      ? service
          .from("semester_members")
          .select("practical_group_id")
          .eq("semester_id", semester.id)
          .eq("student_id", profile.id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    // Aniversários: get_directory() devolve só "DD/MM" (nunca o ano).
    supabase.rpc("get_directory", { p_semester_id: semester.id }),
  ]);
  const needsGroup = !!membership && !membership.practical_group_id && (groups?.length ?? 0) > 0;

  const firstName = profile?.display_name || profile?.full_name.split(" ")[0] || "";
  const clock = semesterClock(semester, now);
  const nextEvent = events?.[0];
  const { title: semesterTitle, period } = splitLabel(semester.label);
  const base = `/${semester.code}`;
  const fullName = profile?.full_name || firstName || "Aluno";
  const avatarUrl = await getMyAvatarUrl(profile?.avatar_path);
  const today = longToday.format(now);
  const completion = profile ? profileCompletion(profile) : null;
  const birthdays = await upcomingBirthdays(directory ?? [], now, profile?.id ?? null);

  return (
    <PageTransition>
      <div className="flex flex-col gap-8">
        {/* Saudação (large title) */}
        <section className="flex items-center justify-between gap-4 pt-1">
          <div className="min-w-0">
            <p className="text-muted-foreground text-sm font-medium first-letter:uppercase">{today}</p>
            <h1 className="mt-0.5 truncate text-[2rem] leading-[1.1] font-extrabold tracking-[-0.03em]">
              {greeting(now)}
              {firstName ? `, ${firstName}` : ""}
            </h1>
          </div>
          <Link
            href="/perfil"
            aria-label="Meu perfil"
            className="focus-visible:ring-ring/40 shrink-0 rounded-full transition-transform outline-none focus-visible:ring-[3px] active:scale-95"
          >
            <Avatar name={fullName} src={avatarUrl} size="lg" decorative className="shadow-card" />
          </Link>
        </section>

        {/* Herói: relógio do semestre + próximo compromisso */}
        <HeroCard aria-label="Andamento do semestre">
          <div className="flex flex-col gap-5 p-5 pb-4">
            <p className="text-sm font-semibold text-white/80">
              {semesterTitle}
              {period ? <span data-numeric className="font-medium text-white/65"> · {period}</span> : null}
            </p>

            {clock.phase === "after" ? (
              <div className="flex flex-col gap-1.5">
                <p className="text-[1.75rem] leading-tight font-extrabold tracking-[-0.03em] text-balance">
                  Semestre concluído. Que jornada!
                </p>
                <p className="text-sm text-white/80">
                  De <time dateTime={semester.starts_on}>{clean(plainDate.format(dayValue(semester.starts_on)))}</time>{" "}
                  a <time dateTime={semester.ends_on}>{clean(plainDate.format(dayValue(semester.ends_on)))}</time>. Tudo
                  continua guardado aqui.
                </p>
              </div>
            ) : (
              <div className="flex items-end gap-3">
                <p data-numeric className="text-[4.5rem] leading-[0.8] font-extrabold tracking-[-0.05em]">
                  {clock.days}
                </p>
                <p className="pb-1 text-[0.95rem] leading-snug font-semibold text-balance text-white/90">
                  {clock.phase === "before"
                    ? clock.days === 1
                      ? "dia para as aulas começarem"
                      : "dias para as aulas começarem"
                    : clock.days === 0
                      ? "é o último dia do semestre!"
                      : clock.days === 1
                        ? "dia para o fim do semestre"
                        : "dias para o fim do semestre"}
                </p>
              </div>
            )}

            {clock.phase === "running" ? (
              <div className="flex flex-col gap-2">
                <div
                  role="progressbar"
                  aria-label="Semestre concluído"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(clock.progress * 100)}
                  className="h-1.5 overflow-hidden rounded-full bg-white/22"
                >
                  <div
                    className="h-full rounded-full bg-white shadow-[0_0_12px_oklch(1_0_0/60%)]"
                    style={{ width: `${Math.max(3, clock.progress * 100)}%` }}
                  />
                </div>
                <div data-numeric className="flex justify-between text-xs font-medium text-white/75">
                  <time dateTime={semester.starts_on}>{clean(plainDate.format(dayValue(semester.starts_on)))}</time>
                  <span>{Math.round(clock.progress * 100)}% concluído</span>
                  <time dateTime={semester.ends_on}>{clean(plainDate.format(dayValue(semester.ends_on)))}</time>
                </div>
              </div>
            ) : null}
          </div>

          {nextEvent ? (
            <div className="px-2 pb-2">
              <HeroInset className="transition-colors hover:bg-white/20">
                <Link
                  href={`${base}/calendario`}
                  className="flex min-h-16 items-center gap-3 rounded-2xl px-3 py-3 outline-none focus-visible:ring-2 focus-visible:ring-white/70"
                >
                  <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-white/20">
                    <CalendarDays className="size-5" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs font-semibold text-white/75">Próximo compromisso</span>
                    <span className="block truncate font-bold">{nextEvent.title}</span>
                    <time data-numeric dateTime={nextEvent.starts_at} className="block truncate text-xs text-white/80">
                      {formatDateTime(nextEvent.starts_at, nextEvent.all_day)}
                    </time>
                  </span>
                  <ChevronRight className="size-5 shrink-0 text-white/70" aria-hidden />
                </Link>
              </HeroInset>
            </div>
          ) : null}
        </HeroCard>

        {/* Atalhos rápidos */}
        <QuickActionGrid aria-label="Atalhos" className="-mt-1">
          <QuickAction href={`${base}/mural`} label="Mural" tone="violet" icon={<Users aria-hidden />} />
          <QuickAction href={`${base}/avisos`} label="Avisos" tone="coral" icon={<Megaphone aria-hidden />} />
          <QuickAction
            href={`${base}/calendario`}
            label="Calendário"
            tone="blue"
            icon={<CalendarDays aria-hidden />}
          />
          <QuickAction href={`${base}/demandas`} label="Demandas" tone="green" icon={<ClipboardList aria-hidden />} />
          <QuickAction href={`${base}/horarios`} label="Horários" tone="amber" icon={<CalendarClock aria-hidden />} />
          <QuickAction href={`${base}/faltas`} label="Faltas" tone="pink" icon={<ClipboardCheck aria-hidden />} />
          <QuickAction
            href={`${base}/classificados`}
            label="Classificados"
            tone="coral"
            icon={<ShoppingBag aria-hidden />}
          />
          <QuickAction href={`${base}/contato`} label="Contato" tone="violet" icon={<MessageSquareText aria-hidden />} />
        </QuickActionGrid>

        {profile ? <NowNextCard semester={semester} studentId={profile.id} href={`${base}/horarios`} /> : null}

        <NextMeetingCard semesterId={semester.id} base={base} />

        {needsGroup ? <CompleteProfileCard groups={groups ?? []} /> : null}

        {completion ? <ProfileCompletionCard percent={completion.percent} missing={completion.missing} /> : null}

        <BirthdaysWeek items={birthdays} base={base} />

        {/* Avisos recentes */}
        <section className="flex flex-col gap-3">
          <SectionHeading title="Avisos recentes" href={`${base}/avisos`} linkLabel="Ver todos" />
          {announcements && announcements.length > 0 ? (
            <List>
              {announcements.map((a) => (
                <ListItem
                  key={a.id}
                  href={`${base}/avisos/${a.id}`}
                  leading={
                    <span
                      className={cn(
                        "grid size-10 place-items-center rounded-full",
                        a.is_urgent ? "bg-destructive/12 text-destructive" : "bg-primary/10 text-primary",
                      )}
                    >
                      {a.is_urgent ? (
                        <TriangleAlert className="size-[1.1rem]" aria-hidden />
                      ) : (
                        <Megaphone className="size-[1.1rem]" aria-hidden />
                      )}
                    </span>
                  }
                  title={a.title}
                  subtitle={
                    a.published_at ? (
                      <time data-numeric dateTime={a.published_at}>
                        {formatDate(a.published_at)}
                      </time>
                    ) : undefined
                  }
                  trailing={
                    a.is_urgent || a.is_official ? (
                      <span className="flex gap-1">
                        {a.is_urgent ? <Badge variant="destructive">Urgente</Badge> : null}
                        {a.is_official && !a.is_urgent ? <Badge variant="secondary">Oficial</Badge> : null}
                      </span>
                    ) : undefined
                  }
                />
              ))}
            </List>
          ) : (
            <EmptyState
              icon={<Megaphone aria-hidden />}
              title="Nenhum aviso por enquanto"
              description="Os recados da turma vão aparecer aqui."
            />
          )}
        </section>

        {/* Próximos eventos */}
        <section className="flex flex-col gap-3">
          <SectionHeading title="Próximos eventos" href={`${base}/calendario`} linkLabel="Agenda" />
          {events && events.length > 0 ? (
            <List>
              {events.map((e) => {
                const tone = EVENT_TONE[e.kind as keyof typeof EVENT_TONE] ?? EVENT_TONE.outro;
                const date = new Date(e.starts_at);
                return (
                  <ListItem
                    key={e.id}
                    leading={
                      <time
                        dateTime={e.starts_at}
                        className={cn(
                          "squircle flex size-12 flex-col items-center justify-center rounded-xl leading-none",
                          tone.tile,
                        )}
                      >
                        <span className="text-[0.6rem] font-bold uppercase">{clean(monthShort.format(date))}</span>
                        <span data-numeric className="mt-0.5 text-lg font-extrabold tracking-tight">
                          {dayNum.format(date)}
                        </span>
                      </time>
                    }
                    title={e.title}
                    subtitle={
                      <span data-numeric className="flex items-center gap-1">
                        <span className="shrink-0">{formatDateTime(e.starts_at, e.all_day)}</span>
                        {e.location ? (
                          <>
                            <MapPin className="ml-1 size-3 shrink-0" aria-hidden />
                            <span className="truncate">{e.location}</span>
                          </>
                        ) : null}
                      </span>
                    }
                    trailing={<Badge variant={tone.badge}>{EVENT_LABEL[e.kind] ?? "Evento"}</Badge>}
                  />
                );
              })}
            </List>
          ) : (
            <EmptyState
              icon={<CalendarDays aria-hidden />}
              title="Agenda livre"
              description="Quando sair prova, entrega ou feriado, aparece aqui."
            />
          )}
        </section>

        <footer className="text-muted-foreground flex flex-col items-center gap-0.5 pb-2 text-center text-xs">
          <p className="font-semibold">Feito pela turma, pra turma</p>
          <p>Foz do Iguaçu ⇄ Ciudad del Este</p>
        </footer>
      </div>
    </PageTransition>
  );
}
