import type { Metadata } from "next";
import { BookOpen, CalendarCheck, Lock } from "lucide-react";

import { AbsenceHistory, type HistoryItem } from "@/components/absences/absence-history";
import { AbsenceMeters, type SubjectMeter } from "@/components/absences/absence-meters";
import { LogAbsence } from "@/components/absences/log-absence";
import { PageHeader } from "@/components/brand/page-header";
import { PageTransition } from "@/components/brand/page-transition";
import { SectionHeading } from "@/components/brand/section-heading";
import { EmptyState } from "@/components/common/empty-state";
import { getCurrentProfile } from "@/lib/auth/guards";
import { longDate, todayYmd } from "@/lib/calendar/dates";
import { APP_TIMEZONE } from "@/lib/env";
import { subjectColor } from "@/lib/schedule/colors";
import { loadMySchedule } from "@/lib/schedule/data";
import { absenceStatus, maxAbsences, type AbsenceState } from "@/lib/schedule/rules";
import { getSemesterByCode } from "@/lib/semesters";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Faltas" };

const SEVERITY: Record<AbsenceState, number> = { estourou: 0, atencao: 1, ok: 2 };

export default async function FaltasPage({ params }: PageProps<"/[semestre]/faltas">) {
  const { semestre } = await params;
  // O layout já validou o semestre e o login.
  const semester = (await getSemesterByCode(semestre))!;
  const profile = (await getCurrentProfile())!;
  const supabase = await createClient();

  // Tudo com o RLS do aluno: as faltas que voltam são só as dele.
  const [{ data: subjects }, { data: absences }, schedule] = await Promise.all([
    supabase.from("subjects").select("*").eq("semester_id", semester.id).order("name"),
    supabase
      .from("absences")
      .select("id, subject_id, occurred_on, quantity, created_at, subjects!inner(semester_id)")
      .eq("student_id", profile.id)
      .eq("subjects.semester_id", semester.id)
      .order("occurred_on", { ascending: false })
      .order("created_at", { ascending: false }),
    loadMySchedule(semester.id, profile.id, supabase),
  ]);

  const today = todayYmd(APP_TIMEZONE);
  const subjectList = (subjects ?? []).map((s) => ({ ...s, tone: subjectColor(s) }));
  const absenceList = absences ?? [];

  const used = new Map<string, number>();
  for (const a of absenceList) used.set(a.subject_id, (used.get(a.subject_id) ?? 0) + a.quantity);

  const meters: SubjectMeter[] = subjectList
    .map((s) => {
      const max = s.max_absences ?? maxAbsences(s.total_classes, s.max_absence_pct);
      const u = used.get(s.id) ?? 0;
      return { id: s.id, name: s.name, professor: s.professor, color: s.tone, used: u, max, ...absenceStatus(u, max) };
    })
    .sort((a, b) => SEVERITY[a.state] - SEVERITY[b.state] || b.ratio - a.ratio || a.name.localeCompare(b.name, "pt-BR"));

  const nameById = new Map(subjectList.map((s) => [s.id, s]));
  const history: HistoryItem[] = absenceList.flatMap((a) => {
    const s = nameById.get(a.subject_id);
    return s ? [{ id: a.id, day: a.occurred_on, quantity: a.quantity, subjectName: s.name, color: s.tone }] : [];
  });

  const over = meters.filter((m) => m.state === "estourou").length;
  const warn = meters.filter((m) => m.state === "atencao").length;
  const totalUsed = meters.reduce((n, m) => n + m.used, 0);
  const summary =
    over > 0
      ? `${over} ${over === 1 ? "matéria passou" : "matérias passaram"} do limite${warn ? ` e ${warn} ${warn === 1 ? "pede" : "pedem"} atenção` : ""}.`
      : warn > 0
        ? `${warn} ${warn === 1 ? "matéria pede" : "matérias pedem"} atenção: você já usou 75% ou mais do limite.`
        : totalUsed > 0
          ? "Tudo dentro do limite."
          : "Nenhuma falta até agora.";

  const started = today >= semester.starts_on;
  const maxDay = today > semester.ends_on ? semester.ends_on : today;

  return (
    <PageTransition>
      <div className="flex flex-col gap-7">
        <PageHeader title="Faltas">
          <p className="text-[0.95rem] text-pretty">
            Anote suas faltas e veja quantas ainda pode ter em cada matéria antes de reprovar.
          </p>
          <p className="text-muted-foreground flex items-center gap-1.5 text-[0.95rem]">
            <Lock className="size-4 shrink-0" aria-hidden />
            Seus colegas não veem as suas faltas; só você e a representação da turma.
          </p>
        </PageHeader>

        {subjectList.length === 0 ? (
          <EmptyState
            icon={<BookOpen aria-hidden />}
            title="As matérias ainda não foram cadastradas"
            description="Quando a representação cadastrar as matérias e a carga horária, o contador de faltas começa a funcionar."
          />
        ) : (
          <>
            {started ? (
              <LogAbsence
                today={today}
                minDay={semester.starts_on}
                maxDay={maxDay}
                subjects={subjectList.map((s) => ({ id: s.id, name: s.name, color: s.tone }))}
                slots={schedule.slots.map((s) => ({
                  id: s.id,
                  weekday: s.weekday,
                  start: s.start,
                  end: s.end,
                  units: s.units,
                  subjectId: s.subjectId,
                }))}
                logged={absenceList.map((a) => ({ subjectId: a.subject_id, day: a.occurred_on, quantity: a.quantity }))}
              />
            ) : (
              <p className="bg-secondary text-secondary-foreground squircle rounded-2xl px-4 py-3 text-sm font-medium">
                As aulas começam em {longDate(semester.starts_on)}. Dá para lançar faltas a partir desse dia.
              </p>
            )}

            <section className="flex flex-col gap-3">
              <div className="flex flex-col gap-0.5">
                <SectionHeading title="Por matéria" />
                <p
                  className={
                    over > 0 ? "text-destructive text-sm font-medium" : warn > 0 ? "text-warning text-sm font-medium" : "text-muted-foreground text-sm"
                  }
                >
                  {summary}
                </p>
              </div>
              <AbsenceMeters meters={meters} />
              <p className="text-muted-foreground px-1 text-xs text-pretty">
                O limite vem da carga horária de cada matéria (padrão: 25%). Confira sempre com o controle oficial da faculdade.
              </p>
            </section>

            <section className="flex flex-col gap-3">
              <SectionHeading title="Histórico" />
              {history.length > 0 ? (
                <AbsenceHistory items={history} today={today} />
              ) : (
                <EmptyState
                  icon={<CalendarCheck aria-hidden />}
                  title="Presença perfeita"
                  description="Nenhuma falta lançada neste semestre."
                />
              )}
            </section>
          </>
        )}
      </div>
    </PageTransition>
  );
}
