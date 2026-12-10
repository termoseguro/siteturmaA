import type { Metadata } from "next";
import Link from "next/link";
import { BookOpen, CalendarClock, ListPlus, MapPin, Plus, Users } from "lucide-react";

import { EmptyState } from "@/components/common/empty-state";
import { SlotActions, SubjectActions } from "@/components/schedule/admin/row-actions";
import { SubjectTile } from "@/components/schedule/subject-tile";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { subjectColor } from "@/lib/schedule/colors";
import { classUnits, hm, maxAbsences, WEEK_ORDER, WEEKDAY_NAMES } from "@/lib/schedule/rules";
import { listSemesters } from "@/lib/semesters";
import { createClient } from "@/lib/supabase/server";
import { materiasHref, resolveAdminSemester } from "./semester";

export const metadata: Metadata = { title: "Matérias e horários" };

const pct = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });

export default async function AdminSubjectsPage({ searchParams }: PageProps<"/admin/materias">) {
  const { semestre } = await searchParams;
  const [semester, semesters] = await Promise.all([resolveAdminSemester(semestre), listSemesters()]);

  if (!semester) {
    return (
      <EmptyState
        icon={<BookOpen aria-hidden />}
        title="Crie um semestre primeiro"
        description="Matérias e horários pertencem a um semestre. Cadastre-o em Semestres e grupos."
      />
    );
  }

  const supabase = await createClient();
  const [{ data: subjects }, { data: slots }, { data: groups }] = await Promise.all([
    supabase.from("subjects").select("*").eq("semester_id", semester.id).order("name"),
    supabase
      .from("class_schedule")
      .select("id, subject_id, weekday, starts_at, ends_at, room, practical_group_id, subjects!inner(semester_id)")
      .eq("subjects.semester_id", semester.id)
      .order("starts_at"),
    supabase.from("practical_groups").select("id, name").eq("semester_id", semester.id).order("sort_order"),
  ]);

  const subjectList = subjects ?? [];
  const slotList = slots ?? [];
  const subjectById = new Map(subjectList.map((s) => [s.id, s]));
  const groupNames = new Map((groups ?? []).map((g) => [g.id, g.name]));

  // Horas por semana de cada matéria (turma toda + o maior grupo, para não somar grupos paralelos).
  const weekly = new Map<string, number>();
  for (const s of subjectList) {
    const own = slotList.filter((sl) => sl.subject_id === s.id);
    const whole = own.filter((sl) => !sl.practical_group_id).reduce((n, sl) => n + classUnits(hm(sl.starts_at), hm(sl.ends_at)), 0);
    const perGroup = new Map<string, number>();
    for (const sl of own) {
      if (!sl.practical_group_id) continue;
      perGroup.set(sl.practical_group_id, (perGroup.get(sl.practical_group_id) ?? 0) + classUnits(hm(sl.starts_at), hm(sl.ends_at)));
    }
    weekly.set(s.id, whole + Math.max(0, ...perGroup.values()));
  }

  const days = WEEK_ORDER.map((d) => ({ weekday: d, slots: slotList.filter((s) => s.weekday === d) })).filter(
    (d) => d.slots.length > 0,
  );

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-bold tracking-[-0.02em]">Matérias e horários</h1>
          <p className="text-muted-foreground text-sm text-pretty">
            {subjectList.length === 0
              ? "A carga horária define o limite de faltas; a grade aparece nos horários de cada aluno."
              : `${subjectList.length} ${subjectList.length === 1 ? "matéria" : "matérias"} e ${slotList.length} ${slotList.length === 1 ? "aula" : "aulas"} por semana em ${semester.label}.`}
          </p>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="outline">
            <Link href={materiasHref(semester, "/importar")}>
              <ListPlus aria-hidden /> Importar grade
            </Link>
          </Button>
          <Button asChild>
            <Link href={materiasHref(semester, "/nova")}>
              <Plus aria-hidden /> Nova matéria
            </Link>
          </Button>
        </div>
      </header>

      {semesters.length > 1 ? (
        <form className="-mt-4 flex items-center gap-2" action="/admin/materias">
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

      <section aria-labelledby="materias" className="flex flex-col gap-2">
        <h2 id="materias" className="px-1 text-base font-bold tracking-[-0.01em]">
          Matérias
        </h2>
        {subjectList.length === 0 ? (
          <EmptyState
            icon={<BookOpen aria-hidden />}
            title="Nenhuma matéria ainda"
            description="O jeito mais rápido é importar a grade: as matérias que faltarem são criadas junto."
          />
        ) : (
          <ul className="surface squircle flex flex-col overflow-hidden rounded-2xl">
            {subjectList.map((s) => {
              const limit = s.max_absences ?? maxAbsences(s.total_classes, s.max_absence_pct);
              const hours = weekly.get(s.id) ?? 0;
              const editHref = materiasHref(semester, `/${s.id}`);
              return (
                <li key={s.id} className="flex items-center gap-3 py-2.5 pr-2 pl-3 not-first:border-t sm:pl-4">
                  <SubjectTile name={s.name} color={subjectColor(s)} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">
                      <Link href={editHref} className="rounded outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/40">
                        {s.name}
                      </Link>
                      {s.code ? <span className="text-muted-foreground font-medium"> ({s.code})</span> : null}
                    </span>
                    <span className="text-muted-foreground mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-xs">
                      {s.professor ? <span className="truncate">{s.professor}</span> : null}
                      <span data-numeric>{s.total_classes} aulas</span>
                      <span data-numeric>
                        Limite de {limit} {limit === 1 ? "falta" : "faltas"} ({pct.format(s.max_absence_pct)}%)
                      </span>
                      {hours > 0 ? <span data-numeric>{hours}h por semana</span> : <span>Sem horário na grade</span>}
                    </span>
                  </span>
                  <SubjectActions id={s.id} name={s.name} editHref={editHref} />
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="grade" className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3 px-1">
          <h2 id="grade" className="text-base font-bold tracking-[-0.01em]">
            Grade semanal
          </h2>
          {subjectList.length > 0 ? (
            <Button asChild variant="ghost" size="sm" className="text-primary">
              <Link href={materiasHref(semester, "/horario/novo")}>
                <Plus aria-hidden /> Novo horário
              </Link>
            </Button>
          ) : null}
        </div>
        {days.length === 0 ? (
          <EmptyState
            icon={<CalendarClock aria-hidden />}
            title="Grade vazia"
            description="Cole a grade em Importar grade ou cadastre os horários um a um."
          />
        ) : (
          days.map(({ weekday, slots: daySlots }) => (
            <div key={weekday} className="flex flex-col gap-1.5">
              <h3 className="text-muted-foreground px-1 text-sm font-semibold">{WEEKDAY_NAMES[weekday]}</h3>
              <ul className="surface squircle flex flex-col overflow-hidden rounded-2xl">
                {daySlots.map((sl) => {
                  const subject = subjectById.get(sl.subject_id);
                  if (!subject) return null;
                  const editHref = materiasHref(semester, `/horario/${sl.id}`);
                  const time = `${hm(sl.starts_at)}–${hm(sl.ends_at)}`;
                  return (
                    <li key={sl.id} className="flex items-center gap-3 py-2.5 pr-2 pl-3 not-first:border-t sm:pl-4">
                      <span data-numeric className="w-24 shrink-0 text-sm font-semibold">
                        {time}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">
                          <Link href={editHref} className="rounded outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/40">
                            {subject.name}
                          </Link>
                        </span>
                        <span className="text-muted-foreground mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs">
                          {sl.room ? (
                            <span className="inline-flex min-w-0 items-center gap-1">
                              <MapPin className="size-3.5 shrink-0" aria-hidden />
                              <span className="truncate">{sl.room}</span>
                            </span>
                          ) : (
                            <span>Sem sala</span>
                          )}
                          {sl.practical_group_id ? (
                            <Badge variant="secondary" className="px-2 py-0">
                              <Users aria-hidden />
                              {groupNames.get(sl.practical_group_id) ?? "Grupo"}
                            </Badge>
                          ) : (
                            <span>Turma toda</span>
                          )}
                        </span>
                      </span>
                      <SlotActions id={sl.id} label={`${subject.name}, ${WEEKDAY_NAMES[weekday]} ${time}`} editHref={editHref} />
                    </li>
                  );
                })}
              </ul>
            </div>
          ))
        )}
      </section>
    </div>
  );
}
