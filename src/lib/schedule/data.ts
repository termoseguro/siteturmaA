import "server-only";

import { addDays, diffDays, zonedParts } from "@/lib/calendar/dates";
import { APP_TIMEZONE } from "@/lib/env";
import { subjectColor, type SubjectColor } from "@/lib/schedule/colors";
import { classUnits, hm, nowAndNext } from "@/lib/schedule/rules";
import type { Semester } from "@/lib/semesters";
import { createClient } from "@/lib/supabase/server";

export type ScheduleSlot = {
  id: string;
  weekday: number;
  start: string;
  end: string;
  units: number;
  room: string | null;
  notes: string | null;
  subjectId: string;
  subjectName: string;
  professor: string | null;
  color: SubjectColor;
  groupId: string | null;
  groupName: string | null;
};

export type NowNext = {
  current: ScheduleSlot | null;
  next: { slot: ScheduleSlot; dayOffset: number; day: string } | null;
};

type Supabase = Awaited<ReturnType<typeof createClient>>;

/**
 * Grade do aluno no semestre: aulas da turma toda + as do grupo prático dele.
 * Sem grupo escolhido, só a turma toda. Leitura com o RLS do aluno.
 */
export async function loadMySchedule(semesterId: string, studentId: string, supabase?: Supabase) {
  const db = supabase ?? (await createClient());
  const [{ data: rows, error }, { data: groups }, { data: membership }] = await Promise.all([
    db
      .from("class_schedule")
      .select("id, weekday, starts_at, ends_at, room, notes, practical_group_id, subjects!inner(*)")
      .eq("subjects.semester_id", semesterId)
      .order("weekday")
      .order("starts_at"),
    db.from("practical_groups").select("id, name").eq("semester_id", semesterId).order("sort_order"),
    db
      .from("semester_members")
      .select("practical_group_id")
      .eq("semester_id", semesterId)
      .eq("student_id", studentId)
      .maybeSingle(),
  ]);
  if (error) console.error("[horarios] falha ao ler a grade", error.message);

  const myGroupId = membership?.practical_group_id ?? null;
  const groupNames = new Map((groups ?? []).map((g) => [g.id, g.name]));
  const all = (rows ?? []).map((r) => toSlot(r, groupNames));
  const slots = all.filter((s) => !s.groupId || s.groupId === myGroupId);

  return {
    slots,
    hasAnySchedule: all.length > 0,
    groups: groups ?? [],
    myGroupId,
    myGroupName: myGroupId ? (groupNames.get(myGroupId) ?? null) : null,
  };
}

type Row = {
  id: string;
  weekday: number;
  starts_at: string;
  ends_at: string;
  room: string | null;
  notes: string | null;
  practical_group_id: string | null;
  subjects: { id: string; name: string; professor: string | null; color?: string | null };
};

export function toSlot(r: Row, groupNames: Map<string, string>): ScheduleSlot {
  const start = hm(r.starts_at);
  const end = hm(r.ends_at);
  return {
    id: r.id,
    weekday: r.weekday,
    start,
    end,
    units: classUnits(start, end),
    room: r.room,
    notes: r.notes,
    subjectId: r.subjects.id,
    subjectName: r.subjects.name,
    professor: r.subjects.professor,
    color: subjectColor(r.subjects),
    groupId: r.practical_group_id,
    groupName: r.practical_group_id ? (groupNames.get(r.practical_group_id) ?? null) : null,
  };
}

/**
 * Aula de agora e a próxima, no fuso da turma, respeitando o período do semestre:
 * antes do início, a próxima é a primeira aula a partir do primeiro dia; depois do fim, nada.
 */
export function computeNowNext(slots: ScheduleSlot[], semester: Pick<Semester, "starts_on" | "ends_on">, now = new Date()): NowNext {
  if (slots.length === 0) return { current: null, next: null };
  const { ymd: today, hm: time } = zonedParts(now, APP_TIMEZONE);
  if (today > semester.ends_on) return { current: null, next: null };

  const before = today < semester.starts_on;
  const base = before ? semester.starts_on : today;
  const baseWeekday = new Date(`${base}T12:00:00Z`).getUTCDay();
  const { current, next } = nowAndNext(slots, baseWeekday, before ? "00:00" : time);
  const lead = before ? diffDays(today, semester.starts_on) : 0;

  if (!next) return { current: before ? null : current, next: null };
  const day = addDays(base, next.dayOffset);
  if (day > semester.ends_on) return { current: before ? null : current, next: null };
  return {
    current: before ? null : current,
    next: { slot: next.slot, dayOffset: next.dayOffset + lead, day },
  };
}
