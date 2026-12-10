"use client";

import { useId, useRef, useState, type KeyboardEvent } from "react";
import { MapPin, StickyNote, UserRound, Users } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import type { ScheduleSlot } from "@/lib/schedule/data";
import { SUBJECT_TONE } from "@/lib/schedule/colors";
import { WEEKDAY_NAMES, WEEKDAY_SHORT } from "@/lib/schedule/rules";
import { cn } from "@/lib/utils";

export type WeekDay = { weekday: number; ymd: string; slots: ScheduleSlot[] };

/**
 * Grade da semana em abas por dia (hoje aberto por padrão), com "Agora" e "Próxima"
 * marcados na aula certa. Setas do teclado trocam de dia.
 */
export function WeekView({
  days,
  today,
  defaultWeekday,
  currentId,
  nextId,
}: {
  days: WeekDay[];
  today: string;
  defaultWeekday: number;
  currentId: string | null;
  nextId: string | null;
}) {
  const [selected, setSelected] = useState(defaultWeekday);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const baseId = useId();
  const active = days.find((d) => d.weekday === selected) ?? days[0];

  function onKey(e: KeyboardEvent<HTMLDivElement>) {
    const i = days.findIndex((d) => d.weekday === selected);
    let to = -1;
    if (e.key === "ArrowRight") to = (i + 1) % days.length;
    else if (e.key === "ArrowLeft") to = (i - 1 + days.length) % days.length;
    else if (e.key === "Home") to = 0;
    else if (e.key === "End") to = days.length - 1;
    if (to < 0) return;
    e.preventDefault();
    setSelected(days[to].weekday);
    tabs.current[to]?.focus();
  }

  return (
    <div className="flex flex-col gap-3">
      <div
        role="tablist"
        aria-label="Dias da semana"
        onKeyDown={onKey}
        className="grid gap-1.5"
        style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}
      >
        {days.map((d, i) => {
          const isSelected = d.weekday === active.weekday;
          const isToday = d.ymd === today;
          return (
            <button
              key={d.weekday}
              ref={(el) => {
                tabs.current[i] = el;
              }}
              id={`${baseId}-tab-${d.weekday}`}
              role="tab"
              type="button"
              aria-selected={isSelected}
              aria-controls={`${baseId}-panel`}
              tabIndex={isSelected ? 0 : -1}
              onClick={() => setSelected(d.weekday)}
              className={cn(
                "squircle flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-xl text-xs font-semibold transition-[background-color,color] duration-200",
                "focus-visible:ring-ring/40 outline-none focus-visible:ring-[3px]",
                isSelected
                  ? "bg-primary text-primary-foreground shadow-card"
                  : isToday
                    ? "bg-primary/10 text-primary"
                    : d.slots.length === 0
                      ? "text-muted-foreground/70 hover:bg-accent"
                      : "text-muted-foreground hover:bg-accent hover:text-foreground",
              )}
            >
              <span>{WEEKDAY_SHORT[d.weekday]}</span>
              <span data-numeric className="text-base leading-none font-extrabold">
                {Number(d.ymd.slice(8))}
              </span>
              <span className="sr-only">
                {isToday ? ", hoje" : ""}, {d.slots.length} {d.slots.length === 1 ? "aula" : "aulas"}
              </span>
            </button>
          );
        })}
      </div>

      <div id={`${baseId}-panel`} role="tabpanel" aria-labelledby={`${baseId}-tab-${active.weekday}`}>
        {active.slots.length === 0 ? (
          <p className="squircle bg-card/60 text-muted-foreground rounded-2xl border px-4 py-8 text-center text-sm">
            Sem aula {active.weekday === 0 || active.weekday === 6 ? "no" : "na"} {WEEKDAY_NAMES[active.weekday].toLowerCase()}.
          </p>
        ) : (
          <ul className="surface squircle flex flex-col overflow-hidden rounded-2xl">
            {active.slots.map((s) => {
              const now = s.id === currentId && active.ymd === today;
              const next = s.id === nextId;
              return (
                <li key={s.id} className={cn("group/li flex items-start gap-3 pl-3", now && "bg-highlight/8")}>
                  <span
                    className={cn(
                      "squircle mt-3 flex w-15 shrink-0 flex-col items-center rounded-xl py-1.5 leading-tight",
                      SUBJECT_TONE[s.color].tile,
                    )}
                  >
                    <span data-numeric className="text-sm font-extrabold">
                      {s.start}
                    </span>
                    <span data-numeric className="text-[0.7rem] font-semibold opacity-80">
                      {s.end}
                    </span>
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col gap-1 py-3 pr-4 group-not-first/li:border-t">
                    <div className="flex items-start justify-between gap-2">
                      <p className="min-w-0 text-[0.95rem] leading-snug font-semibold">{s.subjectName}</p>
                      {now ? (
                        <Badge variant="highlight">Agora</Badge>
                      ) : next ? (
                        <Badge variant="secondary">Próxima</Badge>
                      ) : null}
                    </div>
                    <p className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.8rem]">
                      <span className={cn("inline-flex min-w-0 items-center gap-1", s.room && "text-foreground font-medium")}>
                        <MapPin className="size-3.5 shrink-0" aria-hidden />
                        <span className="truncate">{s.room ?? "Sala não informada"}</span>
                      </span>
                      {s.groupName ? (
                        <span className="inline-flex items-center gap-1">
                          <Users className="size-3.5 shrink-0" aria-hidden />
                          Prática, {s.groupName}
                        </span>
                      ) : null}
                      {s.professor ? (
                        <span className="inline-flex min-w-0 items-center gap-1">
                          <UserRound className="size-3.5 shrink-0" aria-hidden />
                          <span className="truncate">{s.professor}</span>
                        </span>
                      ) : null}
                    </p>
                    {s.notes ? (
                      <p className="text-muted-foreground flex items-start gap-1 text-xs">
                        <StickyNote className="mt-px size-3.5 shrink-0" aria-hidden />
                        {s.notes}
                      </p>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
