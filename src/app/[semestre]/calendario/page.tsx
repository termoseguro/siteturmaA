import type { Metadata } from "next";

import { HeroCard } from "@/components/brand/hero-card";
import { PageHeader } from "@/components/brand/page-header";
import { PageTransition } from "@/components/brand/page-transition";
import { CalendarView } from "@/components/calendar/calendar-view";
import { SubscribePanel } from "@/components/calendar/subscribe-panel";
import { getCurrentProfile } from "@/lib/auth/guards";
import { capitalize, diffDays, longDate, todayYmd } from "@/lib/calendar/dates";
import { toCalendarItem, type CalendarItem } from "@/lib/calendar/events";
import { APP_TIMEZONE, publicEnv } from "@/lib/env";
import { getSemesterByCode } from "@/lib/semesters";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Agenda" };

export default async function CalendarioPage({ params }: PageProps<"/[semestre]/calendario">) {
  const { semestre } = await params;
  // O layout já validou o semestre e o login.
  const semester = (await getSemesterByCode(semestre))!;
  const profile = (await getCurrentProfile())!;
  const supabase = await createClient();

  const [{ data: events }, { data: groups }, { data: membership }] = await Promise.all([
    supabase
      .from("calendar_events")
      .select("id, kind, title, description, location, starts_at, ends_at, all_day, canceled_at, practical_group_id")
      .eq("semester_id", semester.id)
      .order("starts_at"),
    supabase.from("practical_groups").select("id, name").eq("semester_id", semester.id).order("sort_order"),
    supabase
      .from("semester_members")
      .select("practical_group_id")
      .eq("semester_id", semester.id)
      .eq("student_id", profile.id)
      .maybeSingle(),
  ]);

  const groupNames = new Map((groups ?? []).map((g) => [g.id, g.name]));
  const items = (events ?? []).map((e) => toCalendarItem(e, APP_TIMEZONE, groupNames));
  const myGroupId = membership?.practical_group_id ?? null;
  const today = todayYmd(APP_TIMEZONE);

  const nextExam = items.find(
    (it) => it.kind === "prova" && !it.canceled && it.day >= today && (!it.groupId || it.groupId === myGroupId),
  );
  const feedUrl = new URL("/api/calendar.ics", publicEnv.NEXT_PUBLIC_APP_URL).toString();

  return (
    <PageTransition>
      <div className="flex flex-col gap-6">
        <PageHeader title="Agenda" description="Provas, entregas e feriados do semestre." />

        {nextExam ? <ExamCountdown exam={nextExam} today={today} /> : null}

        <SubscribePanel feedUrl={feedUrl} token={profile.calendar_token} />

        <CalendarView items={items} groups={groups ?? []} myGroupId={myGroupId} today={today} />
      </div>
    </PageTransition>
  );
}

function ExamCountdown({ exam, today }: { exam: CalendarItem; today: string }) {
  const days = diffDays(today, exam.day);
  return (
    <HeroCard aria-label="Próxima prova">
      <div className="flex items-end gap-4 p-5">
        {days > 1 ? (
          <p data-numeric className="text-[4rem] leading-[0.8] font-extrabold tracking-[-0.04em]">
            {days}
          </p>
        ) : null}
        <div className="min-w-0 flex-1 pb-0.5">
          <p className="text-[1.05rem] leading-snug font-bold text-balance">
            {days === 0 ? "Hoje tem prova: " : days === 1 ? "Amanhã tem prova: " : "dias para a prova de "}
            {exam.title}
          </p>
          <p data-numeric className="mt-1 text-sm text-white/85">
            <time dateTime={exam.day}>{capitalize(longDate(exam.day))}</time>
            {exam.time ? `, às ${exam.time.split("–")[0]}` : ""}
            {exam.location ? `, ${exam.location}` : ""}
          </p>
        </div>
      </div>
    </HeroCard>
  );
}
