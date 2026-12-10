import type { Metadata } from "next";
import Link from "next/link";
import { CalendarClock, Users } from "lucide-react";

import { PageHeader } from "@/components/brand/page-header";
import { PageTransition } from "@/components/brand/page-transition";
import { EmptyState } from "@/components/common/empty-state";
import { NowNextList } from "@/components/schedule/now-next";
import { WeekView, type WeekDay } from "@/components/schedule/week-view";
import { getCurrentProfile } from "@/lib/auth/guards";
import { addDays, todayYmd, weekdayOf } from "@/lib/calendar/dates";
import { APP_TIMEZONE } from "@/lib/env";
import { computeNowNext, loadMySchedule } from "@/lib/schedule/data";
import { WEEK_ORDER } from "@/lib/schedule/rules";
import { getSemesterByCode } from "@/lib/semesters";

export const metadata: Metadata = { title: "Horários" };

export default async function HorariosPage({ params }: PageProps<"/[semestre]/horarios">) {
  const { semestre } = await params;
  // O layout já validou o semestre e o login.
  const semester = (await getSemesterByCode(semestre))!;
  const profile = (await getCurrentProfile())!;
  const { slots, hasAnySchedule, groups, myGroupId, myGroupName } = await loadMySchedule(semester.id, profile.id);

  const today = todayYmd(APP_TIMEZONE);
  const todayWeekday = weekdayOf(today);
  const monday = addDays(today, -((todayWeekday + 6) % 7));

  // Seg–sex sempre; sábado e domingo só quando têm aula.
  const days: WeekDay[] = WEEK_ORDER.map((weekday) => ({
    weekday,
    ymd: addDays(monday, (weekday + 6) % 7),
    slots: slots.filter((s) => s.weekday === weekday),
  })).filter((d) => (d.weekday >= 1 && d.weekday <= 5) || d.slots.length > 0);

  const defaultWeekday = days.some((d) => d.weekday === todayWeekday) ? todayWeekday : days[0].weekday;
  const nowNext = computeNowNext(slots, semester);
  const nextId = nowNext.next && nowNext.next.dayOffset < 7 ? nowNext.next.slot.id : null;
  const base = `/${semester.code}`;

  const description = myGroupName
    ? `Aulas da turma toda e do ${myGroupName}.`
    : groups.length > 0
      ? "Aulas da turma toda."
      : "Grade semanal da turma.";

  return (
    <PageTransition>
      <div className="flex flex-col gap-6">
        <PageHeader title="Horários" description={description} />

        {!hasAnySchedule ? (
          <EmptyState
            icon={<CalendarClock aria-hidden />}
            title="A grade ainda não foi cadastrada"
            description="Assim que o delegado publicar os horários e as salas, eles aparecem aqui."
          />
        ) : (
          <>
            {!myGroupId && groups.length > 0 ? (
              <p className="bg-secondary text-secondary-foreground squircle flex items-start gap-2.5 rounded-2xl px-4 py-3 text-sm font-medium text-pretty">
                <Users className="mt-0.5 size-4 shrink-0" aria-hidden />
                <span>
                  Escolha seu grupo prático na{" "}
                  <Link href={base} className="underline decoration-current/40 underline-offset-2 hover:decoration-current">
                    tela inicial
                  </Link>{" "}
                  para ver também as aulas práticas.
                </span>
              </p>
            ) : null}

            <NowNextList data={nowNext} />

            <WeekView
              days={days}
              today={today}
              defaultWeekday={defaultWeekday}
              currentId={nowNext.current?.id ?? null}
              nextId={nextId}
            />
          </>
        )}
      </div>
    </PageTransition>
  );
}
