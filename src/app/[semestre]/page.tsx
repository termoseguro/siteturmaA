import Link from "next/link";
import { ArrowRight, CalendarDays, MapPin, Megaphone } from "lucide-react";

import { Handwritten } from "@/components/brand/handwritten";
import { PageTransition } from "@/components/brand/page-transition";
import { PaperCard } from "@/components/brand/paper-card";
import { SectionHeading } from "@/components/brand/section-heading";
import { Stamp } from "@/components/brand/stamp";
import { EmptyState } from "@/components/common/empty-state";
import { CompleteProfileCard } from "@/components/students/complete-profile-card";
import { getCurrentProfile } from "@/lib/auth/guards";
import { formatDate, formatDateTime } from "@/lib/dates";
import { APP_TIMEZONE } from "@/lib/env";
import { getSemesterByCode, type Semester } from "@/lib/semesters";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { cn } from "@/lib/utils";

const EVENT_LABEL: Record<string, string> = {
  prova: "Prova",
  entrega: "Entrega",
  feriado: "Feriado",
  aula_extra: "Aula extra",
  outro: "Evento",
};

const EVENT_TONE = {
  prova: "destructive",
  entrega: "highlight",
  feriado: "primary",
  aula_extra: "ink",
  outro: "muted",
} as const;

// ----- Datas no fuso da turma -------------------------------------------------

const DAY_MS = 86_400_000;
const isoDay = new Intl.DateTimeFormat("en-CA", { timeZone: APP_TIMEZONE });
const dayNum = new Intl.DateTimeFormat("pt-BR", { timeZone: APP_TIMEZONE, day: "2-digit" });
const monthShort = new Intl.DateTimeFormat("pt-BR", { timeZone: APP_TIMEZONE, month: "short" });
const weekdayShort = new Intl.DateTimeFormat("pt-BR", { timeZone: APP_TIMEZONE, weekday: "short" });
const plainDate = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", day: "2-digit", month: "short" });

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

export default async function SemesterHome({ params }: PageProps<"/[semestre]">) {
  const { semestre } = await params;
  // O layout já validou o semestre e o login; aqui só buscamos os dados.
  const semester = (await getSemesterByCode(semestre))!;
  const profile = await getCurrentProfile();
  const supabase = await createClient();
  const now = new Date();

  const service = createServiceClient();
  const [{ data: events }, { data: announcements }, { data: groups }, { data: membership }] = await Promise.all([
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
  ]);
  const needsGroup = !!membership && !membership.practical_group_id && (groups?.length ?? 0) > 0;

  const firstName = profile?.display_name || profile?.full_name.split(" ")[0] || "";
  const clock = semesterClock(semester, now);
  const nextEvent = events?.[0];
  const { title: semesterTitle, period } = splitLabel(semester.label);
  const base = `/${semester.code}`;

  return (
    <PageTransition>
      <div className="flex flex-col gap-10">
        {/* Capa do anuário */}
        <section className="flex flex-col gap-2 pt-3">
          <p className="text-muted-foreground flex flex-wrap items-center gap-x-2 text-[0.7rem] font-semibold tracking-[0.18em] uppercase">
            <span>Anuário da turma</span>
            <span aria-hidden className="bg-highlight size-1 rounded-full" />
            <span data-numeric>{semester.label}</span>
          </p>
          <h1
            className="text-[2.75rem] leading-[1.02] font-semibold sm:text-6xl"
            style={{ fontVariationSettings: '"SOFT" 50, "opsz" 144' }}
          >
            Olá{firstName ? ", " : ""}
            {firstName ? <em className="text-primary font-semibold">{firstName}</em> : null}!
          </h1>
          <div className="flex items-start justify-between gap-4">
            <p className="text-muted-foreground max-w-md text-[0.95rem]">
              Este é o nosso anuário vivo: cada aviso, prova e rolê da turma fica guardado aqui.
            </p>
            <Handwritten className="shrink-0 rotate-[-4deg] pt-1 text-xl">Foz ⇄ CDE</Handwritten>
          </div>
        </section>

        {/* Destaque: relógio do semestre + próximo evento */}
        <section
          aria-label="Andamento do semestre"
          className="bg-primary text-primary-foreground shadow-paper-lg squircle relative overflow-hidden rounded-3xl"
        >
          <div
            aria-hidden
            className="pointer-events-none absolute -top-16 -right-14 size-52 rounded-full border-[1.5px] border-dashed border-current opacity-15"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 opacity-60 mix-blend-soft-light [background-image:var(--paper-noise)]"
          />
          <div className="relative flex flex-col gap-4 px-6 pt-6 pb-5">
            <p className="text-[0.7rem] font-semibold tracking-[0.18em] uppercase opacity-80">
              {semesterTitle}
              {period ? <span data-numeric> · {period}</span> : null}
            </p>

            {clock.phase === "after" ? (
              <div className="flex flex-col gap-1">
                <p className="font-display text-3xl leading-tight font-semibold text-balance">
                  Página concluída. <span className="text-highlight italic">Que semestre!</span>
                </p>
                <p className="text-sm opacity-85">
                  De <time dateTime={semester.starts_on}>{clean(plainDate.format(dayValue(semester.starts_on)))}</time>{" "}
                  a <time dateTime={semester.ends_on}>{clean(plainDate.format(dayValue(semester.ends_on)))}</time>,
                  fica guardado no anuário.
                </p>
              </div>
            ) : (
              <div className="flex items-end gap-4">
                <p
                  data-numeric
                  className="font-display text-highlight text-7xl leading-[0.85] font-semibold tracking-tight sm:text-8xl"
                  style={{ fontVariationSettings: '"opsz" 144, "SOFT" 0' }}
                >
                  {clock.days}
                </p>
                <p className="pb-1 text-base leading-snug font-medium text-balance">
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
              <div className="flex flex-col gap-1.5">
                <div
                  role="progressbar"
                  aria-label="Semestre concluído"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(clock.progress * 100)}
                  className="bg-primary-foreground/15 h-2 overflow-hidden rounded-full"
                >
                  <div
                    className="bg-highlight h-full rounded-full"
                    style={{ width: `${Math.max(3, clock.progress * 100)}%` }}
                  />
                </div>
                <div data-numeric className="flex justify-between text-xs opacity-80">
                  <time dateTime={semester.starts_on}>{clean(plainDate.format(dayValue(semester.starts_on)))}</time>
                  <span>{Math.round(clock.progress * 100)}% do caminho</span>
                  <time dateTime={semester.ends_on}>{clean(plainDate.format(dayValue(semester.ends_on)))}</time>
                </div>
              </div>
            ) : null}
          </div>

          {nextEvent ? (
            <Link
              href={`${base}/calendario`}
              className="group/next hover:bg-primary-foreground/8 relative flex min-h-14 items-center gap-3 border-t-2 border-dashed border-current/20 px-6 py-3.5 transition-colors"
            >
              <CalendarDays className="size-5 shrink-0 opacity-80" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block text-[0.68rem] font-semibold tracking-[0.16em] uppercase opacity-75">
                  Próximo na agenda
                </span>
                <span className="block truncate font-semibold">{nextEvent.title}</span>
              </span>
              <time data-numeric dateTime={nextEvent.starts_at} className="shrink-0 text-sm opacity-85">
                {formatDateTime(nextEvent.starts_at, nextEvent.all_day)}
              </time>
              <ArrowRight
                className="size-4 shrink-0 opacity-70 transition-transform duration-200 group-hover/next:translate-x-0.5"
                aria-hidden
              />
            </Link>
          ) : null}
        </section>

        {needsGroup ? <CompleteProfileCard groups={groups ?? []} /> : null}

        {/* Agenda */}
        <section className="flex flex-col gap-4">
          <SectionHeading
            eyebrow="Agenda"
            icon={<CalendarDays aria-hidden />}
            title="Próximos eventos"
            href={`${base}/calendario`}
            linkLabel="Ver agenda"
          />
          {events && events.length > 0 ? (
            <PaperCard>
              <ul className="divide-y-2 divide-dashed">
                {events.map((e) => (
                  <li key={e.id} className="flex items-center gap-4 px-4 py-3.5">
                    <time
                      dateTime={e.starts_at}
                      className="bg-background squircle flex w-14 shrink-0 flex-col items-center rounded-xl border py-1.5 leading-none"
                    >
                      <span className="text-muted-foreground text-[0.62rem] font-semibold tracking-wider uppercase">
                        {clean(weekdayShort.format(new Date(e.starts_at)))}
                      </span>
                      <span data-numeric className="font-display my-0.5 text-2xl font-semibold">
                        {dayNum.format(new Date(e.starts_at))}
                      </span>
                      <span className="text-primary text-[0.62rem] font-bold tracking-wider uppercase">
                        {clean(monthShort.format(new Date(e.starts_at)))}
                      </span>
                    </time>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{e.title}</p>
                      <p data-numeric className="text-muted-foreground flex items-center gap-1 truncate text-sm">
                        {formatDateTime(e.starts_at, e.all_day)}
                        {e.location ? (
                          <>
                            <span aria-hidden>·</span>
                            <MapPin className="size-3.5 shrink-0" aria-hidden />
                            <span className="truncate">{e.location}</span>
                          </>
                        ) : null}
                      </p>
                    </div>
                    <Stamp tone={EVENT_TONE[e.kind as keyof typeof EVENT_TONE] ?? "muted"} tilt="right">
                      {EVENT_LABEL[e.kind] ?? "Evento"}
                    </Stamp>
                  </li>
                ))}
              </ul>
            </PaperCard>
          ) : (
            <EmptyState
              icon={<CalendarDays aria-hidden />}
              title="Nada marcado por enquanto"
              description="Quando sair prova, entrega ou feriado, aparece aqui."
            />
          )}
        </section>

        {/* Mural de avisos */}
        <section className="flex flex-col gap-4">
          <SectionHeading
            eyebrow="Mural"
            icon={<Megaphone aria-hidden />}
            title="Últimos avisos"
            href={`${base}/avisos`}
            linkLabel="Ver todos"
          />
          {announcements && announcements.length > 0 ? (
            <ul className="grid gap-5 pt-2 sm:grid-cols-2">
              {announcements.map((a, i) => (
                <li key={a.id} className={cn(i === 0 && announcements.length !== 2 && "sm:col-span-2")}>
                  <PaperCard tape tilt={i % 2 === 0 ? "left" : "right"} className="h-full">
                    <Link
                      href={`${base}/avisos/${a.id}`}
                      className="focus-visible:ring-ring/40 flex h-full min-h-24 flex-col gap-2 rounded-2xl px-5 pt-6 pb-4 outline-none focus-visible:ring-[3px]"
                    >
                      {a.is_urgent || a.is_official ? (
                        <span className="flex gap-1.5">
                          {a.is_urgent ? (
                            <Stamp tone="destructive" tilt="left">
                              Urgente
                            </Stamp>
                          ) : null}
                          {a.is_official ? <Stamp tone="primary">Oficial</Stamp> : null}
                        </span>
                      ) : null}
                      <p className="font-display text-lg leading-snug font-semibold text-balance">{a.title}</p>
                      {a.published_at ? (
                        <time data-numeric dateTime={a.published_at} className="text-muted-foreground mt-auto text-xs">
                          {formatDate(a.published_at)}
                        </time>
                      ) : null}
                    </Link>
                  </PaperCard>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              icon={<Megaphone aria-hidden />}
              title="Nenhum aviso publicado ainda"
              description="O mural está limpinho. Os recados da turma vão aparecer aqui."
            />
          )}
        </section>

        <footer className="flex flex-col items-center gap-1 pt-2 pb-2 text-center">
          <Handwritten className="text-2xl">feito pela turma, pra turma</Handwritten>
          <p className="text-muted-foreground text-xs">Foz do Iguaçu ⇄ Ciudad del Este</p>
        </footer>
      </div>
    </PageTransition>
  );
}
