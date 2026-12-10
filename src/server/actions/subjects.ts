"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { audit } from "@/lib/audit";
import { requireStaff } from "@/lib/auth/guards";
import { diffDays } from "@/lib/calendar/dates";
import { fieldErrorsFrom, type ActionState } from "@/lib/forms";
import { runOnce } from "@/lib/idempotency";
import { SUBJECT_COLORS } from "@/lib/schedule/colors";
import {
  classUnits,
  estimateTotalClasses,
  hm,
  normalizeText,
  parseScheduleImport,
  resolveSchedule,
  SCHEDULE_IMPORT_MAX_LINES,
  slotKey,
} from "@/lib/schedule/rules";
import { createClient } from "@/lib/supabase/server";

// Escrita do delegado: toda action confere o papel de novo (Server Actions são endpoints públicos)
// e grava no audit_log. O RLS ("subjects: staff", "schedule: staff") é a segunda trava.

type Supabase = Awaited<ReturnType<typeof createClient>>;

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Máximo de ${max} caracteres.`)
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .default(null);

const optionalUuid = z
  .string()
  .transform((v) => (v === "" ? null : v))
  .pipe(z.uuid().nullable())
  .nullable()
  .default(null);

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Hora inválida.");

function getter(formData: FormData) {
  return (k: string) => {
    const v = formData.get(k);
    return typeof v === "string" ? v : undefined;
  };
}

function revalidateAll() {
  revalidatePath("/", "layout");
}

async function groupBelongs(supabase: Supabase, groupId: string, semesterId: string) {
  const { data } = await supabase.from("practical_groups").select("id").eq("id", groupId).eq("semester_id", semesterId).maybeSingle();
  return Boolean(data);
}

// ---------- Matérias ----------

const subjectSchema = z.object({
  id: optionalUuid,
  semester_id: z.uuid(),
  name: z.string().trim().min(2, "Dê um nome.").max(80, "Máximo de 80 caracteres."),
  code: optionalText(20),
  professor: optionalText(80),
  total_classes: z.coerce
    .number("Informe a carga horária.")
    .int("Use um número inteiro.")
    .min(1, "Pelo menos 1 aula.")
    .max(2000, "Confira a carga horária."),
  max_absence_pct: z.coerce
    .number("Informe o limite.")
    .min(0, "Entre 0 e 100.")
    .max(100, "Entre 0 e 100."),
  color: z
    .string()
    .transform((v) => (v === "" ? null : v))
    .pipe(z.enum(SUBJECT_COLORS).nullable())
    .nullable()
    .default(null),
});

export async function saveSubject(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const staff = await requireStaff();
  return runOnce(`subject:${staff.id}`, formData, () => persistSubject(staff.id, formData));
}

async function persistSubject(staffId: string, formData: FormData): Promise<ActionState> {
  const get = getter(formData);
  const parsed = subjectSchema.safeParse({
    id: get("id"),
    semester_id: get("semester_id"),
    name: get("name") ?? "",
    code: get("code"),
    professor: get("professor"),
    total_classes: get("total_classes") ?? "",
    max_absence_pct: (get("max_absence_pct") ?? "").replace(",", "."),
    color: get("color"),
  });
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), message: "Revise os campos marcados." };
  const v = parsed.data;
  const supabase = await createClient();
  const values = {
    name: v.name,
    code: v.code,
    professor: v.professor,
    total_classes: v.total_classes,
    max_absence_pct: Math.round(v.max_absence_pct * 100) / 100,
    color: v.color,
  };

  if (v.id) {
    const { error } = await supabase.from("subjects").update(values).eq("id", v.id).eq("semester_id", v.semester_id);
    if (error) return subjectError(error.code, "Não foi possível salvar a matéria.");
    await audit(staffId, "subject.update", "subject", v.id, { name: v.name });
  } else {
    const { data, error } = await supabase
      .from("subjects")
      .insert({ ...values, semester_id: v.semester_id })
      .select("id")
      .single();
    if (error) return subjectError(error.code, "Não foi possível criar a matéria.");
    await audit(staffId, "subject.create", "subject", data.id, { name: v.name });
  }

  revalidateAll();
  return { ok: true, message: v.id ? "Matéria atualizada." : "Matéria criada." };
}

function subjectError(code: string | undefined, fallback: string): ActionState {
  if (code === "23505") return { fieldErrors: { name: "Já existe uma matéria com esse nome neste semestre." } };
  return { message: fallback };
}

/** Exclui a matéria. Cascata no banco: some com os horários e com as faltas lançadas nela. */
export async function deleteSubject(subjectId: string): Promise<ActionState> {
  const staff = await requireStaff();
  const id = z.uuid().safeParse(subjectId);
  if (!id.success) return { message: "Matéria inválida." };

  const supabase = await createClient();
  const { data, error } = await supabase.from("subjects").delete().eq("id", id.data).select("id, name");
  if (error || !data?.length) return { message: "Não foi possível excluir a matéria." };
  await audit(staff.id, "subject.delete", "subject", id.data, { name: data[0].name });
  revalidateAll();
  return { ok: true, message: `${data[0].name} excluída.` };
}

// ---------- Horários ----------

const slotSchema = z
  .object({
    id: optionalUuid,
    semester_id: z.uuid(),
    subject_id: z.uuid("Escolha a matéria."),
    weekday: z.coerce.number("Escolha o dia.").int().min(0, "Escolha o dia.").max(6, "Escolha o dia."),
    starts_at: time,
    ends_at: time,
    room: optionalText(60),
    notes: optionalText(200),
    practical_group_id: optionalUuid,
  })
  .refine((v) => v.ends_at > v.starts_at, { path: ["ends_at"], message: "O fim precisa ser depois do início." });

type SlotInput = z.infer<typeof slotSchema>;

export async function saveSlot(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const staff = await requireStaff();
  return runOnce(`slot:${staff.id}`, formData, () => persistSlot(staff.id, formData));
}

async function persistSlot(staffId: string, formData: FormData): Promise<ActionState> {
  const get = getter(formData);
  const parsed = slotSchema.safeParse({
    id: get("id"),
    semester_id: get("semester_id"),
    subject_id: get("subject_id") ?? "",
    weekday: get("weekday") ?? "",
    starts_at: get("starts_at") ?? "",
    ends_at: get("ends_at") ?? "",
    room: get("room"),
    notes: get("notes"),
    practical_group_id: get("practical_group_id"),
  });
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), message: "Revise os campos marcados." };
  const v = parsed.data;
  const supabase = await createClient();

  const check = await checkSlotRefs(supabase, v);
  if (check) return check;

  const values = {
    subject_id: v.subject_id,
    weekday: v.weekday,
    starts_at: v.starts_at,
    ends_at: v.ends_at,
    room: v.room,
    notes: v.notes,
    practical_group_id: v.practical_group_id,
  };

  if (v.id) {
    // Garante que o horário editado é de uma matéria deste semestre.
    const { data: own } = await supabase
      .from("class_schedule")
      .select("id, subjects!inner(semester_id)")
      .eq("id", v.id)
      .eq("subjects.semester_id", v.semester_id)
      .maybeSingle();
    if (!own) return { message: "Horário não encontrado." };
    const { error } = await supabase.from("class_schedule").update(values).eq("id", v.id);
    if (error) return { message: "Não foi possível salvar o horário." };
    await audit(staffId, "schedule.update", "class_schedule", v.id, { weekday: v.weekday, starts_at: v.starts_at });
  } else {
    const { data, error } = await supabase.from("class_schedule").insert(values).select("id").single();
    if (error) return { message: "Não foi possível criar o horário." };
    await audit(staffId, "schedule.create", "class_schedule", data.id, { weekday: v.weekday, starts_at: v.starts_at });
  }

  revalidateAll();
  return { ok: true, message: v.id ? "Horário atualizado." : "Horário criado." };
}

async function checkSlotRefs(
  supabase: Supabase,
  v: Pick<SlotInput, "semester_id" | "subject_id" | "practical_group_id">,
): Promise<ActionState | null> {
  const { data: subject } = await supabase
    .from("subjects")
    .select("id")
    .eq("id", v.subject_id)
    .eq("semester_id", v.semester_id)
    .maybeSingle();
  if (!subject) return { fieldErrors: { subject_id: "Essa matéria não é deste semestre." } };
  if (v.practical_group_id && !(await groupBelongs(supabase, v.practical_group_id, v.semester_id))) {
    return { fieldErrors: { practical_group_id: "Esse grupo não é deste semestre." } };
  }
  return null;
}

export type SlotSnapshot = {
  subject_id: string;
  weekday: number;
  starts_at: string;
  ends_at: string;
  room: string | null;
  notes: string | null;
  practical_group_id: string | null;
};

/** Exclui um horário e devolve os dados para o "Desfazer". */
export async function deleteSlot(slotId: string): Promise<ActionState & { snapshot?: SlotSnapshot }> {
  const staff = await requireStaff();
  const id = z.uuid().safeParse(slotId);
  if (!id.success) return { message: "Horário inválido." };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("class_schedule")
    .delete()
    .eq("id", id.data)
    .select("subject_id, weekday, starts_at, ends_at, room, notes, practical_group_id");
  if (error || !data?.length) return { message: "Não foi possível excluir o horário." };
  const row = data[0];
  await audit(staff.id, "schedule.delete", "class_schedule", id.data, { weekday: row.weekday, starts_at: row.starts_at });
  revalidateAll();
  return { ok: true, message: "Horário excluído.", snapshot: { ...row, starts_at: hm(row.starts_at), ends_at: hm(row.ends_at) } };
}

const snapshotSchema = z.object({
  subject_id: z.uuid(),
  weekday: z.number().int().min(0).max(6),
  starts_at: time,
  ends_at: time,
  room: z.string().max(60).nullable(),
  notes: z.string().max(200).nullable(),
  practical_group_id: z.uuid().nullable(),
});

/** Desfaz a exclusão: recria o horário com os mesmos dados. */
export async function restoreSlot(snapshot: SlotSnapshot): Promise<ActionState> {
  const staff = await requireStaff();
  const parsed = snapshotSchema.safeParse(snapshot);
  if (!parsed.success || parsed.data.ends_at <= parsed.data.starts_at) return { message: "Não foi possível desfazer." };
  const supabase = await createClient();
  const { data, error } = await supabase.from("class_schedule").insert(parsed.data).select("id").single();
  if (error) return { message: "Não foi possível desfazer." };
  await audit(staff.id, "schedule.restore", "class_schedule", data.id);
  revalidateAll();
  return { ok: true, message: "Horário de volta." };
}

// ---------- Importação rápida da grade ----------

const importSchema = z.object({
  semester_id: z.uuid(),
  text: z.string().max(30_000, "Texto grande demais."),
  skip_duplicates: z.boolean(),
  create_subjects: z.boolean(),
});

export async function importSchedule(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const staff = await requireStaff();
  return runOnce(`schedule-import:${staff.id}`, formData, () => runImport(staff.id, formData));
}

async function runImport(staffId: string, formData: FormData): Promise<ActionState> {
  const parsed = importSchema.safeParse({
    semester_id: formData.get("semester_id"),
    text: formData.get("text") ?? "",
    skip_duplicates: formData.get("skip_duplicates") === "on",
    create_subjects: formData.get("create_subjects") === "on",
  });
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), message: "Revise os campos." };
  const { semester_id, text, skip_duplicates, create_subjects } = parsed.data;

  const supabase = await createClient();
  const [{ data: semester }, { data: subjects }, { data: groups }, { data: existingRows }] = await Promise.all([
    supabase.from("semesters").select("id, starts_on, ends_on").eq("id", semester_id).maybeSingle(),
    supabase.from("subjects").select("id, name").eq("semester_id", semester_id),
    supabase.from("practical_groups").select("id, name").eq("semester_id", semester_id),
    supabase
      .from("class_schedule")
      .select("weekday, starts_at, ends_at, practical_group_id, subjects!inner(name, semester_id)")
      .eq("subjects.semester_id", semester_id),
  ]);
  if (!semester) return { message: "Semestre não encontrado." };

  const lines = resolveSchedule(parseScheduleImport(text), subjects ?? [], groups ?? []);
  const valid = lines.filter((l) => l.ok);
  if (valid.length === 0) return { fieldErrors: { text: "Nenhuma linha válida para importar." } };
  if (valid.length > SCHEDULE_IMPORT_MAX_LINES) {
    return { fieldErrors: { text: `No máximo ${SCHEDULE_IMPORT_MAX_LINES} aulas por vez.` } };
  }

  const existing = new Set(
    skip_duplicates
      ? (existingRows ?? []).map((r) =>
          slotKey(r.weekday, hm(r.starts_at), hm(r.ends_at), r.subjects.name, r.practical_group_id),
        )
      : [],
  );

  const keep = [];
  let skipped = 0;
  for (const l of valid) {
    if (skip_duplicates && existing.has(l.key)) {
      skipped++;
      continue;
    }
    existing.add(l.key);
    keep.push(l);
  }

  // Matérias novas: criadas com carga estimada pela própria grade (o delegado ajusta depois).
  const subjectIds = new Map((subjects ?? []).map((s) => [normalizeText(s.name), s.id]));
  const missing = new Map<string, { name: string; weekly: number }>();
  for (const l of keep) {
    if (l.subjectId) continue;
    const k = normalizeText(l.subjectName);
    const m = missing.get(k) ?? { name: l.subjectName, weekly: 0 };
    m.weekly += classUnits(l.start, l.end);
    missing.set(k, m);
  }
  if (missing.size > 0 && !create_subjects) {
    return {
      fieldErrors: { text: `Cadastre antes: ${[...missing.values()].map((m) => m.name).join(", ")}.` },
      message: "Há matérias que ainda não existem.",
    };
  }

  let created = 0;
  if (missing.size > 0) {
    const days = diffDays(semester.starts_on, semester.ends_on);
    const { data: newSubjects, error } = await supabase
      .from("subjects")
      .insert(
        [...missing.values()].map((m) => ({
          semester_id,
          name: m.name,
          total_classes: estimateTotalClasses(m.weekly, days),
        })),
      )
      .select("id, name");
    if (error || !newSubjects) return { message: "Não foi possível criar as matérias novas. Nada foi salvo." };
    created = newSubjects.length;
    for (const s of newSubjects) subjectIds.set(normalizeText(s.name), s.id);
    await audit(staffId, "subject.import", "semester", semester_id, { count: created });
  }

  if (keep.length > 0) {
    const rows = keep.map((l) => ({
      subject_id: l.subjectId ?? subjectIds.get(normalizeText(l.subjectName))!,
      weekday: l.weekday,
      starts_at: l.start,
      ends_at: l.end,
      room: l.room,
      practical_group_id: l.groupId,
    }));
    const { error } = await supabase.from("class_schedule").insert(rows);
    if (error) return { message: "Não foi possível importar a grade. Confira e tente de novo." };
    await audit(staffId, "schedule.import", "semester", semester_id, { count: rows.length, skipped });
  }
  revalidateAll();

  const invalid = lines.length - valid.length;
  const parts = [`${keep.length} ${keep.length === 1 ? "aula cadastrada" : "aulas cadastradas"}`];
  if (created) parts.push(`${created} ${created === 1 ? "matéria nova" : "matérias novas"}`);
  if (skipped) parts.push(`${skipped} já ${skipped === 1 ? "existia" : "existiam"}`);
  if (invalid) parts.push(`${invalid} ${invalid === 1 ? "linha ignorada" : "linhas ignoradas"} por erro`);
  return { ok: true, message: `${parts.join(", ")}.` };
}
