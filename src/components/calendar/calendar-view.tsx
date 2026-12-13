"use client";

import { useMemo, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, LayoutList } from "lucide-react";

import { EventRow } from "@/components/calendar/event-row";
import { EmptyState } from "@/components/common/empty-state";
import { Button } from "@/components/ui/button";
import { List } from "@/components/ui/list";
import { NativeSelect } from "@/components/ui/native-select";
import { addDays, capitalize, MONTHS, longDate, relativeDayLabel, weekdayOf } from "@/lib/calendar/dates";
import type { CalendarItem } from "@/lib/calendar/events";
import { EVENT_KIND_LABEL, EVENT_KIND_TONE, EVENT_KINDS, type EventKind } from "@/lib/calendar/kinds";
import { cn } from "@/lib/utils";

type Group = { id: string; name: string };
type View = "agenda" | "mes";

const WEEK_INITIALS = ["D", "S", "T", "Q", "Q", "S", "S"];
const WEEK_NAMES = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

// Chip com 36px de visual e 44px de área de toque (hit-slop; o trilho tem py-1 para não recortar).
const chipBase =
  "hit-slop relative inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm font-semibold transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40";
const chipIdle = "bg-card text-muted-foreground hover:text-foreground border-border";

/**
 * Agenda do semestre (Client Component): visão em lista por dia e visão de mês com
 * pontinhos. Todas as datas já chegam no fuso da turma (AAAA-MM-DD), inclusive "hoje".
 */
export function CalendarView({
  items,
  groups,
  myGroupId,
  today,
}: {
  items: CalendarItem[];
  groups: Group[];
  myGroupId: string | null;
  today: string;
}) {
  const [view, setView] = useState<View>("agenda");
  const [kinds, setKinds] = useState<EventKind[]>([]);
  const [group, setGroup] = useState<string>(myGroupId ? "mine" : "all");
  const [showPast, setShowPast] = useState(false);
  const [month, setMonth] = useState(today.slice(0, 7));
  const [selected, setSelected] = useState(today);

  const filtered = useMemo(() => {
    const target = group === "mine" ? myGroupId : group === "all" ? null : group;
    return items.filter((it) => {
      if (kinds.length > 0 && !kinds.includes(it.kind)) return false;
      if (target && it.groupId && it.groupId !== target) return false;
      return true;
    });
  }, [items, kinds, group, myGroupId]);

  const filtersActive = kinds.length > 0 || group !== (myGroupId ? "mine" : "all");

  function toggleKind(kind: EventKind) {
    setKinds((prev) => (prev.includes(kind) ? prev.filter((k) => k !== kind) : [...prev, kind]));
  }

  function clearFilters() {
    setKinds([]);
    setGroup(myGroupId ? "mine" : "all");
  }

  if (items.length === 0) {
    return (
      <EmptyState
        icon={<CalendarDays aria-hidden />}
        title="Nada marcado ainda"
        description="Quando o delegado cadastrar provas, entregas e feriados, eles aparecem aqui."
      />
    );
  }

  const myGroupName = groups.find((g) => g.id === myGroupId)?.name;

  return (
    <div className="flex flex-col gap-4">
      {/* Alternância de visão */}
      <div className="bg-muted grid grid-cols-2 gap-1 rounded-xl p-1" role="group" aria-label="Modo de visualização">
        {(
          [
            { id: "agenda", label: "Agenda", icon: LayoutList },
            { id: "mes", label: "Mês", icon: CalendarDays },
          ] as const
        ).map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            aria-pressed={view === id}
            onClick={() => setView(id)}
            className={cn(
              "inline-flex h-10 items-center justify-center gap-2 rounded-lg text-sm font-semibold transition-[background-color,color,box-shadow] outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40",
              view === id ? "bg-card text-foreground shadow-card" : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Icon className="size-4" strokeWidth={view === id ? 2.4 : 1.9} aria-hidden />
            {label}
          </button>
        ))}
      </div>

      {/* Filtros */}
      <div className="flex flex-col gap-2.5">
        <div
          className="-mx-4 -my-1 flex gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none]"
          role="group"
          aria-label="Filtrar por tipo"
        >
          <button
            type="button"
            aria-pressed={kinds.length === 0}
            onClick={() => setKinds([])}
            className={cn(
              chipBase,
              chipIdle,
              "aria-pressed:bg-foreground aria-pressed:text-background aria-pressed:border-foreground",
            )}
          >
            Tudo
          </button>
          {EVENT_KINDS.map((kind) => (
            <button
              key={kind}
              type="button"
              aria-pressed={kinds.includes(kind)}
              onClick={() => toggleKind(kind)}
              className={cn(chipBase, chipIdle, EVENT_KIND_TONE[kind].chip)}
            >
              <span className={cn("size-2 rounded-full", EVENT_KIND_TONE[kind].dot)} aria-hidden />
              {EVENT_KIND_LABEL[kind]}
            </button>
          ))}
        </div>

        {groups.length > 0 ? (
          <div className="flex items-center gap-2">
            <label htmlFor="cal-group" className="text-muted-foreground shrink-0 text-sm font-medium">
              Grupo prático
            </label>
            <NativeSelect id="cal-group" value={group} onChange={(e) => setGroup(e.target.value)} className="h-10">
              {myGroupId ? <option value="mine">Meu grupo{myGroupName ? ` (${myGroupName})` : ""}</option> : null}
              <option value="all">Todos os grupos</option>
              {groups
                .filter((g) => g.id !== myGroupId)
                .map((g) => (
                  <option key={g.id} value={g.id}>
                    Só {g.name}
                  </option>
                ))}
            </NativeSelect>
          </div>
        ) : null}
      </div>

      {view === "agenda" ? (
        <AgendaList
          items={filtered}
          today={today}
          showPast={showPast}
          onShowPast={() => setShowPast(true)}
          onClear={filtersActive ? clearFilters : undefined}
        />
      ) : (
        <MonthGrid
          items={filtered}
          today={today}
          month={month}
          onMonth={setMonth}
          selected={selected}
          onSelect={setSelected}
        />
      )}
    </div>
  );
}

// ----- Agenda ---------------------------------------------------------------------

function groupByDay(items: CalendarItem[], keyOf: (it: CalendarItem) => string) {
  const map = new Map<string, CalendarItem[]>();
  for (const it of items) {
    const key = keyOf(it);
    const list = map.get(key);
    if (list) list.push(it);
    else map.set(key, [it]);
  }
  return [...map.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
}

function AgendaList({
  items,
  today,
  showPast,
  onShowPast,
  onClear,
}: {
  items: CalendarItem[];
  today: string;
  showPast: boolean;
  onShowPast: () => void;
  onClear?: () => void;
}) {
  const past = items.filter((it) => it.endDay < today);
  // Evento de vários dias que já começou aparece em "Hoje" até terminar.
  const upcoming = groupByDay(
    items.filter((it) => it.endDay >= today),
    (it) => (it.day < today ? today : it.day),
  );
  const pastDays = groupByDay(past, (it) => it.day);

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3">
        <EmptyState
          icon={<CalendarDays aria-hidden />}
          title="Nenhum evento com esses filtros"
          description="Tente outro tipo ou outro grupo."
        />
        {onClear ? (
          <Button variant="ghost" onClick={onClear}>
            Limpar filtros
          </Button>
        ) : null}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {past.length > 0 && !showPast ? (
        <Button variant="ghost" size="sm" className="self-center" onClick={onShowPast}>
          Ver {past.length} {past.length === 1 ? "evento anterior" : "eventos anteriores"}
        </Button>
      ) : null}

      {showPast ? pastDays.map(([day, list]) => <DaySection key={`p${day}`} day={day} today={today} items={list} past />) : null}

      {upcoming.length > 0 ? (
        upcoming.map(([day, list]) => <DaySection key={day} day={day} today={today} items={list} />)
      ) : (
        <EmptyState
          icon={<CalendarDays aria-hidden />}
          title="Nada pela frente"
          description="Não há mais eventos marcados neste semestre com esses filtros."
        />
      )}
    </div>
  );
}

function DaySection({ day, today, items, past }: { day: string; today: string; items: CalendarItem[]; past?: boolean }) {
  const isToday = day === today;
  return (
    <section aria-labelledby={`dia-${day}`} className="flex flex-col gap-2">
      {/* Dia passado: só o título fica apagado; os eventos mantêm o contraste para leitura. */}
      <h3 id={`dia-${day}`} className="flex items-center gap-2 px-1 text-[0.95rem] font-bold tracking-[-0.01em]">
        <span className={cn(isToday && "text-primary", past && "text-muted-foreground")}>{relativeDayLabel(day, today)}</span>
        {isToday || day === addDays(today, 1) ? (
          <time dateTime={day} className="text-muted-foreground text-sm font-medium">
            {longDate(day)}
          </time>
        ) : null}
      </h3>
      <List>
        {items.map((it) => (
          <EventRow key={it.id} item={it} />
        ))}
      </List>
    </section>
  );
}

// ----- Mês ------------------------------------------------------------------------

function MonthGrid({
  items,
  today,
  month,
  onMonth,
  selected,
  onSelect,
}: {
  items: CalendarItem[];
  today: string;
  month: string; // AAAA-MM
  onMonth: (m: string) => void;
  selected: string;
  onSelect: (d: string) => void;
}) {
  const [year, mon] = month.split("-").map(Number);
  const first = `${month}-01`;
  const daysInMonth = new Date(Date.UTC(year, mon, 0)).getUTCDate();
  const lead = weekdayOf(first);

  // Dia → eventos (eventos de vários dias marcam todos os dias do intervalo).
  const byDay = useMemo(() => {
    const map = new Map<string, CalendarItem[]>();
    for (const it of items) {
      let d = it.day;
      for (let i = 0; i < 62 && d <= it.endDay; i++, d = addDays(d, 1)) {
        const list = map.get(d);
        if (list) list.push(it);
        else map.set(d, [it]);
      }
    }
    return map;
  }, [items]);

  function shift(delta: number) {
    const date = new Date(Date.UTC(year, mon - 1 + delta, 1));
    const next = date.toISOString().slice(0, 7);
    onMonth(next);
    // Seleciona hoje se estiver no mês; senão o 1º dia com evento; senão o dia 1.
    if (today.startsWith(next)) onSelect(today);
    else {
      const firstWithEvent = [...byDay.keys()].filter((d) => d.startsWith(next)).sort()[0];
      onSelect(firstWithEvent ?? `${next}-01`);
    }
  }

  const selectedItems = selected.startsWith(month) ? (byDay.get(selected) ?? []) : [];

  return (
    <div className="flex flex-col gap-4">
      <div className="surface squircle rounded-2xl p-3 pb-2">
        <div className="flex items-center justify-between pb-2">
          <Button variant="ghost" size="icon" onClick={() => shift(-1)} aria-label="Mês anterior">
            <ChevronLeft className="size-5" aria-hidden />
          </Button>
          <h3 className="text-base font-bold tracking-[-0.01em]" aria-live="polite">
            {capitalize(MONTHS[mon - 1])} <span data-numeric>{year}</span>
          </h3>
          <Button variant="ghost" size="icon" onClick={() => shift(1)} aria-label="Próximo mês">
            <ChevronRight className="size-5" aria-hidden />
          </Button>
        </div>

        <div className="grid grid-cols-7 text-center" aria-hidden>
          {WEEK_INITIALS.map((w, i) => (
            <span key={i} className="text-muted-foreground py-1 text-xs font-semibold">
              {w}
            </span>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-y-1">
          {Array.from({ length: lead }, (_, i) => (
            <span key={`b${i}`} />
          ))}
          {Array.from({ length: daysInMonth }, (_, i) => {
            const day = `${month}-${String(i + 1).padStart(2, "0")}`;
            const list = byDay.get(day) ?? [];
            const active = list.filter((it) => !it.canceled);
            const kindsHere = [...new Set(active.map((it) => it.kind))].slice(0, 3);
            const isToday = day === today;
            const isSelected = day === selected;
            const count = active.length;
            return (
              <button
                key={day}
                type="button"
                onClick={() => onSelect(day)}
                aria-pressed={isSelected}
                aria-label={`${i + 1} de ${MONTHS[mon - 1]}, ${WEEK_NAMES[weekdayOf(day)]}${
                  isToday ? ", hoje" : ""
                }${count ? `, ${count} ${count === 1 ? "evento" : "eventos"}` : ""}`}
                className="group/day flex min-h-12 flex-col items-center justify-start gap-1 rounded-xl pt-1 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40"
              >
                <span
                  data-numeric
                  className={cn(
                    "grid size-8 place-items-center rounded-full text-sm font-semibold transition-colors",
                    isSelected
                      ? "bg-primary text-primary-foreground"
                      : isToday
                        ? "ring-highlight ring-2 ring-inset"
                        : "group-hover/day:bg-accent",
                    day < today && !isSelected && "text-muted-foreground",
                  )}
                >
                  {i + 1}
                </span>
                <span className="flex h-1.5 items-center gap-0.5">
                  {kindsHere.map((k) => (
                    <span key={k} className={cn("size-1.5 rounded-full", EVENT_KIND_TONE[k].dot)} />
                  ))}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <section aria-labelledby="dia-selecionado" className="flex flex-col gap-2">
        <h3 id="dia-selecionado" className="px-1 text-[0.95rem] font-bold tracking-[-0.01em]">
          <span className={cn(selected === today && "text-primary")}>
            {selected.startsWith(month) ? relativeDayLabel(selected, today) : "Escolha um dia"}
          </span>
        </h3>
        {selectedItems.length > 0 ? (
          <List>
            {selectedItems.map((it) => (
              <EventRow key={it.id} item={it} />
            ))}
          </List>
        ) : (
          <p className="text-muted-foreground px-1 text-sm">Nenhum evento neste dia.</p>
        )}
      </section>
    </div>
  );
}
