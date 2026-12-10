import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, ListPlus, MapPin, Plus, Users } from "lucide-react";

import { EventActions } from "@/components/calendar/admin/event-actions";
import { KindIcon } from "@/components/calendar/kind-icon";
import { EmptyState } from "@/components/common/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { capitalize, MONTHS, shortDate, todayYmd, WEEKDAYS_SHORT, weekdayOf } from "@/lib/calendar/dates";
import { toCalendarItem, type CalendarItem } from "@/lib/calendar/events";
import { EVENT_KIND_LABEL, EVENT_KIND_TONE } from "@/lib/calendar/kinds";
import { APP_TIMEZONE } from "@/lib/env";
import { listSemesters } from "@/lib/semesters";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { calendarHref, resolveAdminSemester } from "./semester";

export const metadata: Metadata = { title: "Calendário" };

export default async function AdminCalendarPage({ searchParams }: PageProps<"/admin/calendario">) {
  const { semestre } = await searchParams;
  const [semester, semesters] = await Promise.all([resolveAdminSemester(semestre), listSemesters()]);

  if (!semester) {
    return (
      <EmptyState
        icon={<CalendarDays aria-hidden />}
        title="Crie um semestre primeiro"
        description="O calendário pertence a um semestre. Cadastre-o em Semestres e grupos."
      />
    );
  }

  const supabase = await createClient();
  const [{ data: events }, { data: groups }] = await Promise.all([
    supabase
      .from("calendar_events")
      .select("id, kind, title, description, location, starts_at, ends_at, all_day, canceled_at, practical_group_id")
      .eq("semester_id", semester.id)
      .order("starts_at"),
    supabase.from("practical_groups").select("id, name").eq("semester_id", semester.id),
  ]);

  const groupNames = new Map((groups ?? []).map((g) => [g.id, g.name]));
  const items = (events ?? []).map((e) => toCalendarItem(e, APP_TIMEZONE, groupNames));
  const today = todayYmd(APP_TIMEZONE);

  const byMonth = new Map<string, CalendarItem[]>();
  for (const it of items) {
    const key = it.day.slice(0, 7);
    const list = byMonth.get(key);
    if (list) list.push(it);
    else byMonth.set(key, [it]);
  }
  const upcomingCount = items.filter((it) => !it.canceled && it.endDay >= today).length;

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-bold tracking-[-0.02em]">Calendário</h1>
          <p className="text-muted-foreground text-sm text-pretty">
            {items.length === 0
              ? "Provas, entregas e feriados aparecem na agenda dos alunos e no calendário do celular."
              : `${upcomingCount} ${upcomingCount === 1 ? "evento pela frente" : "eventos pela frente"} em ${semester.label}.`}
          </p>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="outline">
            <Link href={calendarHref(semester, "/importar")}>
              <ListPlus aria-hidden /> Importar lista
            </Link>
          </Button>
          <Button asChild>
            <Link href={calendarHref(semester, "/novo")}>
              <Plus aria-hidden /> Novo evento
            </Link>
          </Button>
        </div>
      </header>

      {semesters.length > 1 ? (
        <form className="flex items-center gap-2" action="/admin/calendario">
          <label htmlFor="semestre" className="text-muted-foreground shrink-0 text-sm font-medium">
            Semestre
          </label>
          <NativeSelect id="semestre" name="semestre" defaultValue={semester.code} className="h-10 max-w-xs">
            {semesters.map((s) => (
              <option key={s.id} value={s.code}>
                {s.label}
                {s.is_active ? " (ativo)" : ""}
              </option>
            ))}
          </NativeSelect>
          <Button type="submit" variant="ghost" size="sm">
            Trocar
          </Button>
        </form>
      ) : null}

      {items.length === 0 ? (
        <EmptyState
          icon={<CalendarDays aria-hidden />}
          title="Nenhum evento ainda"
          description="Comece pela importação: cole as datas do calendário acadêmico, uma por linha."
        />
      ) : (
        [...byMonth.entries()].map(([month, list]) => {
          const [y, m] = month.split("-").map(Number);
          return (
            <section key={month} aria-labelledby={`m-${month}`} className="flex flex-col gap-2">
              <h2 id={`m-${month}`} className="px-1 text-base font-bold tracking-[-0.01em]">
                {capitalize(MONTHS[m - 1])} <span data-numeric className="text-muted-foreground font-semibold">{y}</span>
              </h2>
              <ul className="surface squircle flex flex-col overflow-hidden rounded-2xl">
                {list.map((it) => (
                  <AdminEventRow key={it.id} item={it} today={today} editHref={calendarHref(semester, `/${it.id}`)} />
                ))}
              </ul>
            </section>
          );
        })
      )}
    </div>
  );
}

function AdminEventRow({ item, today, editHref }: { item: CalendarItem; today: string; editHref: string }) {
  const past = item.endDay < today;
  const tone = EVENT_KIND_TONE[item.kind];
  return (
    <li className={cn("flex items-center gap-3 py-2.5 pr-2 pl-3 not-first:border-t sm:pl-4", past && "opacity-60")}>
      <span className="flex w-11 shrink-0 flex-col items-center leading-tight">
        <span className="text-muted-foreground text-[0.7rem] font-semibold">{WEEKDAYS_SHORT[weekdayOf(item.day)]}</span>
        <span data-numeric className={cn("text-lg font-extrabold tracking-[-0.02em]", item.day === today && "text-primary")}>
          {Number(item.day.slice(8))}
        </span>
      </span>
      <span
        className={cn(
          "hidden size-9 shrink-0 place-items-center rounded-lg sm:grid [&_svg]:size-4",
          item.canceled ? "bg-muted text-muted-foreground" : tone.tile,
        )}
      >
        <KindIcon kind={item.kind} />
      </span>
      <span className="min-w-0 flex-1">
        <span className={cn("block truncate text-sm font-semibold", item.canceled && "text-muted-foreground line-through")}>
          <Link href={editHref} className="rounded outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/40">
            {item.title}
          </Link>
        </span>
        <span className="text-muted-foreground mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs">
          <Badge variant={item.canceled ? "muted" : tone.badge} className="px-2 py-0">
            {item.canceled ? "Cancelado" : EVENT_KIND_LABEL[item.kind]}
          </Badge>
          <span data-numeric>
            {item.time ?? (item.endDay !== item.day ? `até ${shortDate(item.endDay)}` : "Dia inteiro")}
          </span>
          {item.location ? (
            <span className="inline-flex min-w-0 items-center gap-1">
              <MapPin className="size-3.5 shrink-0" aria-hidden />
              <span className="truncate">{item.location}</span>
            </span>
          ) : null}
          {item.groupName ? (
            <span className="inline-flex items-center gap-1">
              <Users className="size-3.5 shrink-0" aria-hidden />
              {item.groupName}
            </span>
          ) : null}
        </span>
      </span>
      <EventActions id={item.id} title={item.title} canceled={item.canceled} editHref={editHref} />
    </li>
  );
}
