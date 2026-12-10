"use client";

import { useMemo, useState, type ReactNode } from "react";
import { Check, Loader2, Minus, Plus } from "lucide-react";

import { SubjectTile } from "@/components/schedule/subject-tile";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { addDays, relativeDayLabel, weekdayOf } from "@/lib/calendar/dates";
import type { SubjectColor } from "@/lib/schedule/colors";
import { cn } from "@/lib/utils";
import { useLogAbsence } from "./use-absence-actions";

type Subject = { id: string; name: string; color: SubjectColor };
type Slot = { id: string; weekday: number; start: string; end: string; units: number; subjectId: string };
type Logged = { subjectId: string; day: string; quantity: number };

/**
 * Lançar falta rápido: as aulas do dia (pela grade) viram botões de um toque;
 * embaixo, o lançamento manual (qualquer matéria, quantas aulas).
 */
export function LogAbsence({
  today,
  minDay,
  maxDay,
  subjects,
  slots,
  logged,
}: {
  today: string;
  minDay: string;
  maxDay: string;
  subjects: Subject[];
  slots: Slot[];
  logged: Logged[];
}) {
  const [day, setDay] = useState(maxDay);
  const [subjectId, setSubjectId] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [busy, setBusy] = useState<string | null>(null);
  const { log, pending } = useLogAbsence();
  const subjectById = useMemo(() => new Map(subjects.map((s) => [s.id, s])), [subjects]);

  // Aulas do dia escolhido, somando quando a mesma matéria aparece duas vezes.
  const suggestions = useMemo(() => {
    const wd = weekdayOf(day);
    const map = new Map<string, { subjectId: string; units: number; start: string; end: string }>();
    for (const s of slots.filter((sl) => sl.weekday === wd).sort((a, b) => a.start.localeCompare(b.start))) {
      const cur = map.get(s.subjectId);
      if (cur) {
        cur.units += s.units;
        cur.end = s.end;
      } else map.set(s.subjectId, { subjectId: s.subjectId, units: s.units, start: s.start, end: s.end });
    }
    return [...map.values()].filter((s) => subjectById.has(s.subjectId));
  }, [day, slots, subjectById]);

  const loggedToday = useMemo(() => {
    const m = new Map<string, number>();
    for (const l of logged) if (l.day === day) m.set(l.subjectId, (m.get(l.subjectId) ?? 0) + l.quantity);
    return m;
  }, [logged, day]);

  const yesterday = addDays(today, -1);
  const dayLabel = relativeDayLabel(day, today);
  const canYesterday = yesterday >= minDay && yesterday <= maxDay;

  function quick(s: { subjectId: string; units: number }) {
    setBusy(s.subjectId);
    log({ subjectId: s.subjectId, day, quantity: s.units }, () => setBusy(null));
  }

  function manual() {
    if (!subjectId) return;
    setBusy("manual");
    log({ subjectId, day, quantity }, (res) => {
      setBusy(null);
      if (res.ok) setQuantity(1);
    });
  }

  return (
    <section aria-labelledby="lancar" className="surface squircle flex flex-col gap-4 rounded-2xl p-4">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <h2 id="lancar" className="text-lg leading-tight font-bold tracking-[-0.02em]">
          Lançar falta
        </h2>
        <div className="flex items-center gap-1.5" role="group" aria-label="Dia da falta">
          {maxDay === today ? (
            <DayChip active={day === today} onClick={() => setDay(today)}>
              Hoje
            </DayChip>
          ) : null}
          {canYesterday ? (
            <DayChip active={day === yesterday} onClick={() => setDay(yesterday)}>
              Ontem
            </DayChip>
          ) : null}
          <label className="sr-only" htmlFor="falta-dia">
            Outro dia
          </label>
          <Input
            id="falta-dia"
            type="date"
            value={day}
            min={minDay}
            max={maxDay}
            onChange={(e) => e.target.value && setDay(e.target.value)}
            className="h-11 w-[9.75rem] rounded-full px-3.5 text-sm md:text-sm"
          />
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <p className="text-muted-foreground text-sm font-medium">
          {suggestions.length > 0 ? `Aulas de ${dayLabel.toLowerCase()}: toque na que você faltou` : `Sem aula na grade ${dayLabel === "Hoje" || dayLabel === "Ontem" ? dayLabel.toLowerCase() : "nesse dia"}.`}
        </p>
        {suggestions.length > 0 ? (
          <ul className="grid gap-2 sm:grid-cols-2">
            {suggestions.map((s) => {
              const subject = subjectById.get(s.subjectId)!;
              const done = loggedToday.get(s.subjectId);
              const loading = pending && busy === s.subjectId;
              return (
                <li key={s.subjectId}>
                  <button
                    type="button"
                    onClick={() => quick(s)}
                    disabled={Boolean(done) || pending}
                    className={cn(
                      "squircle flex min-h-14 w-full items-center gap-3 rounded-xl border px-3 py-2 text-left transition-[background-color,border-color,transform] duration-200 ease-(--ease-out-soft)",
                      "focus-visible:ring-ring/40 outline-none focus-visible:ring-[3px] active:scale-[0.98]",
                      done ? "bg-muted/60 cursor-default" : "bg-card hover:bg-accent disabled:opacity-60",
                    )}
                  >
                    <SubjectTile name={subject.name} color={subject.color} className="size-9 rounded-lg text-[0.72rem]" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{subject.name}</span>
                      <span data-numeric className="text-muted-foreground block text-xs">
                        {s.start}–{s.end}
                      </span>
                    </span>
                    <span
                      data-numeric
                      className={cn(
                        "inline-flex h-8 shrink-0 items-center gap-1 rounded-full px-2.5 text-xs font-bold",
                        done ? "bg-success/12 text-success" : "bg-primary/10 text-primary",
                      )}
                    >
                      {loading ? (
                        <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" aria-hidden />
                      ) : done ? (
                        <Check className="size-3.5" strokeWidth={2.6} aria-hidden />
                      ) : (
                        <Plus className="size-3.5" strokeWidth={2.6} aria-hidden />
                      )}
                      {done ? `${done} lançada${done === 1 ? "" : "s"}` : `${s.units} ${s.units === 1 ? "aula" : "aulas"}`}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : null}
      </div>

      <div className="flex flex-col gap-2 border-t pt-4 sm:flex-row sm:items-end">
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <label htmlFor="falta-materia" className="text-sm font-semibold">
            Outra matéria
          </label>
          <NativeSelect id="falta-materia" value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
            <option value="">Escolha a matéria</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="flex items-end gap-2">
          <div className="flex flex-col gap-1.5">
            <span id="falta-qtd" className="text-sm font-semibold">
              Aulas
            </span>
            <div role="group" aria-labelledby="falta-qtd" className="border-input bg-card squircle flex h-11 items-center rounded-xl border">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                disabled={quantity <= 1}
                aria-label="Menos uma aula"
                className="hover:bg-accent grid size-11 place-items-center rounded-l-xl outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40 disabled:opacity-40"
              >
                <Minus className="size-4" aria-hidden />
              </button>
              <output data-numeric aria-live="polite" className="w-7 text-center text-base font-bold">
                {quantity}
              </output>
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.min(12, q + 1))}
                disabled={quantity >= 12}
                aria-label="Mais uma aula"
                className="hover:bg-accent grid size-11 place-items-center rounded-r-xl outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40 disabled:opacity-40"
              >
                <Plus className="size-4" aria-hidden />
              </button>
            </div>
          </div>
          <Button type="button" onClick={manual} disabled={!subjectId || pending} className="flex-1 sm:flex-none">
            {pending && busy === "manual" ? <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden /> : null}
            Lançar
          </Button>
        </div>
      </div>
    </section>
  );
}

function DayChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "h-11 rounded-full border px-4 text-sm font-semibold transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40",
        active ? "bg-primary text-primary-foreground border-transparent" : "bg-card text-muted-foreground hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}
