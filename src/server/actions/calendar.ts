"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { audit } from "@/lib/audit";
import { requireStaff, requireStudent } from "@/lib/auth/guards";
import { zonedParts, zonedToUtcIso } from "@/lib/calendar/dates";
import { duplicateKey, IMPORT_MAX_LINES, parseImport } from "@/lib/calendar/import";
import { EVENT_KINDS } from "@/lib/calendar/kinds";
import { APP_TIMEZONE } from "@/lib/env";
import { fieldErrorsFrom, type ActionState } from "@/lib/forms";
import { runOnce } from "@/lib/idempotency";
import { createClient } from "@/lib/supabase/server";

// Toda action confere o papel de novo: Server Actions são endpoints públicos.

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

const optionalTime = z
  .string()
  .transform((v) => (v === "" ? null : v))
  .pipe(
    z
      .string()
      .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Hora inválida.")
      .nullable(),
  )
  .nullable()
  .default(null);

const optionalDate = z
  .string()
  .transform((v) => (v === "" ? null : v))
  .pipe(z.iso.date("Data inválida.").nullable())
  .nullable()
  .default(null);

const eventSchema = z
  .object({
    id: optionalUuid,
    semester_id: z.uuid(),
    kind: z.enum(EVENT_KINDS, "Escolha o tipo."),
    title: z.string().trim().min(2, "Dê um título.").max(120, "Máximo de 120 caracteres."),
    description: optionalText(2000),
    location: optionalText(120),
    all_day: z.boolean(),
    start_date: z.iso.date("Informe a data."),
    start_time: optionalTime,
    end_date: optionalDate,
    end_time: optionalTime,
    practical_group_id: optionalUuid,
    subject_id: optionalUuid,
  })
  .superRefine((v, ctx) => {
    if (!v.all_day && !v.start_time) {
      ctx.addIssue({ code: "custom", path: ["start_time"], message: "Informe a hora (ou marque dia inteiro)." });
    }
    if (v.end_date && v.end_date < v.start_date) {
      ctx.addIssue({ code: "custom", path: ["end_date"], message: "O fim precisa ser depois do início." });
    }
    if (!v.all_day && v.start_time && v.end_time && (v.end_date ?? v.start_date) === v.start_date && v.end_time <= v.start_time) {
      ctx.addIssue({ code: "custom", path: ["end_time"], message: "O fim precisa ser depois do início." });
    }
  });

function formToObject(formData: FormData) {
  const get = (k: string) => {
    const v = formData.get(k);
    return typeof v === "string" ? v : undefined;
  };
  return {
    id: get("id"),
    semester_id: get("semester_id"),
    kind: get("kind"),
    title: get("title") ?? "",
    description: get("description"),
    location: get("location"),
    all_day: formData.get("all_day") === "on",
    start_date: get("start_date") ?? "",
    start_time: get("start_time"),
    end_date: get("end_date"),
    end_time: get("end_time"),
    practical_group_id: get("practical_group_id"),
    subject_id: get("subject_id"),
  };
}

/** Converte os campos do formulário (fuso da turma) para a convenção gravada no banco. */
function toInstants(v: z.infer<typeof eventSchema>) {
  if (v.all_day) {
    const starts_at = zonedToUtcIso(v.start_date, "00:00", APP_TIMEZONE);
    const ends_at = v.end_date && v.end_date > v.start_date ? zonedToUtcIso(v.end_date, "00:00", APP_TIMEZONE) : null;
    return { starts_at, ends_at };
  }
  const starts_at = zonedToUtcIso(v.start_date, v.start_time!, APP_TIMEZONE);
  const ends_at = v.end_time ? zonedToUtcIso(v.end_date ?? v.start_date, v.end_time, APP_TIMEZONE) : null;
  return { starts_at, ends_at };
}

export async function saveEvent(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const staff = await requireStaff();
  return runOnce(`event:${staff.id}`, formData, () => persistEvent(staff.id, formData));
}

async function persistEvent(staffId: string, formData: FormData): Promise<ActionState> {
  const parsed = eventSchema.safeParse(formToObject(formData));
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), message: "Revise os campos marcados." };
  const v = parsed.data;
  const supabase = await createClient();

  if (v.practical_group_id) {
    const { data: group } = await supabase
      .from("practical_groups")
      .select("id")
      .eq("id", v.practical_group_id)
      .eq("semester_id", v.semester_id)
      .maybeSingle();
    if (!group) return { fieldErrors: { practical_group_id: "Esse grupo não é deste semestre." } };
  }

  const values = {
    kind: v.kind,
    title: v.title,
    description: v.description,
    location: v.location,
    all_day: v.all_day,
    practical_group_id: v.practical_group_id,
    subject_id: v.subject_id,
    ...toInstants(v),
  };

  if (v.id) {
    const { error } = await supabase.from("calendar_events").update(values).eq("id", v.id).eq("semester_id", v.semester_id);
    if (error) return { message: "Não foi possível salvar o evento." };
    await audit(staffId, "event.update", "calendar_event", v.id, { title: v.title, kind: v.kind });
  } else {
    const { data, error } = await supabase
      .from("calendar_events")
      .insert({ ...values, semester_id: v.semester_id, created_by: staffId })
      .select("id")
      .single();
    if (error) return { message: "Não foi possível criar o evento." };
    await audit(staffId, "event.create", "calendar_event", data.id, { title: v.title, kind: v.kind });
  }

  revalidatePath("/", "layout");
  return { ok: true, message: v.id ? "Evento atualizado." : "Evento criado." };
}

/** Cancela (continua no feed .ics com STATUS:CANCELLED) ou reativa um evento. */
export async function setEventCanceled(eventId: string, canceled: boolean): Promise<ActionState> {
  const staff = await requireStaff();
  const id = z.uuid().safeParse(eventId);
  if (!id.success) return { message: "Evento inválido." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("calendar_events")
    .update({ canceled_at: canceled ? new Date().toISOString() : null })
    .eq("id", id.data);
  if (error) return { message: "Não foi possível atualizar o evento." };
  await audit(staff.id, canceled ? "event.cancel" : "event.restore", "calendar_event", id.data);
  revalidatePath("/", "layout");
  return { ok: true, message: canceled ? "Evento cancelado." : "Evento reativado." };
}

/** Exclui de vez. Só para eventos já cancelados (o feed teve chance de avisar o cancelamento). */
export async function deleteEvent(eventId: string): Promise<ActionState> {
  const staff = await requireStaff();
  const id = z.uuid().safeParse(eventId);
  if (!id.success) return { message: "Evento inválido." };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("calendar_events")
    .delete()
    .eq("id", id.data)
    .not("canceled_at", "is", null)
    .select("id, title");
  if (error || !data?.length) return { message: "Cancele o evento antes de excluir." };
  await audit(staff.id, "event.delete", "calendar_event", id.data, { title: data[0].title });
  revalidatePath("/", "layout");
  return { ok: true, message: "Evento excluído." };
}

// ---------- Importação rápida ----------

const importSchema = z.object({
  semester_id: z.uuid(),
  text: z.string().max(40_000, "Texto grande demais."),
  practical_group_id: optionalUuid,
  skip_duplicates: z.boolean(),
});

export async function importEvents(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const staff = await requireStaff();
  return runOnce(`event-import:${staff.id}`, formData, () => runImport(staff.id, formData));
}

async function runImport(staffId: string, formData: FormData): Promise<ActionState> {
  const parsed = importSchema.safeParse({
    semester_id: formData.get("semester_id"),
    text: formData.get("text") ?? "",
    practical_group_id: formData.get("practical_group_id") ?? "",
    skip_duplicates: formData.get("skip_duplicates") === "on",
  });
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), message: "Revise os campos." };
  const { semester_id, text, practical_group_id, skip_duplicates } = parsed.data;

  const supabase = await createClient();
  const { data: semester } = await supabase.from("semesters").select("id, starts_on").eq("id", semester_id).maybeSingle();
  if (!semester) return { message: "Semestre não encontrado." };

  if (practical_group_id) {
    const { data: group } = await supabase
      .from("practical_groups")
      .select("id")
      .eq("id", practical_group_id)
      .eq("semester_id", semester_id)
      .maybeSingle();
    if (!group) return { fieldErrors: { practical_group_id: "Esse grupo não é deste semestre." } };
  }

  const lines = parseImport(text, Number(semester.starts_on.slice(0, 4)));
  const valid = lines.filter((l) => l.ok);
  if (valid.length === 0) return { fieldErrors: { text: "Nenhuma linha válida para importar." } };
  if (valid.length > IMPORT_MAX_LINES) {
    return { fieldErrors: { text: `No máximo ${IMPORT_MAX_LINES} eventos por vez.` } };
  }

  let existing = new Set<string>();
  if (skip_duplicates) {
    const { data } = await supabase
      .from("calendar_events")
      .select("title, starts_at")
      .eq("semester_id", semester_id)
      .is("canceled_at", null);
    existing = new Set((data ?? []).map((e) => duplicateKey(zonedParts(e.starts_at, APP_TIMEZONE).ymd, e.title)));
  }

  const rows = [];
  let skipped = 0;
  for (const l of valid) {
    const key = duplicateKey(l.day, l.title);
    if (skip_duplicates && existing.has(key)) {
      skipped++;
      continue;
    }
    existing.add(key); // evita duplicar dentro do próprio texto colado
    const allDay = !l.startTime;
    rows.push({
      semester_id,
      practical_group_id,
      kind: l.kind,
      title: l.title,
      location: l.location,
      all_day: allDay,
      starts_at: zonedToUtcIso(l.day, l.startTime ?? "00:00", APP_TIMEZONE),
      ends_at: l.endTime ? zonedToUtcIso(l.day, l.endTime, APP_TIMEZONE) : null,
      created_by: staffId,
    });
  }

  if (rows.length > 0) {
    const { error } = await supabase.from("calendar_events").insert(rows);
    if (error) return { message: "Não foi possível importar. Nada foi salvo." };
    await audit(staffId, "event.import", "semester", semester_id, { count: rows.length, skipped });
    revalidatePath("/", "layout");
  }

  const invalid = lines.length - valid.length;
  const parts = [`${rows.length} ${rows.length === 1 ? "evento cadastrado" : "eventos cadastrados"}`];
  if (skipped) parts.push(`${skipped} já ${skipped === 1 ? "existia" : "existiam"}`);
  if (invalid) parts.push(`${invalid} ${invalid === 1 ? "linha ignorada" : "linhas ignoradas"} por erro`);
  return { ok: true, message: `${parts.join(", ")}.` };
}

// ---------- Link pessoal do feed .ics (ação do próprio aluno) ----------

/** Gera um novo token do feed: o link antigo para de funcionar na hora. */
export async function regenerateCalendarToken(): Promise<{ ok: boolean; token?: string; message?: string }> {
  const profile = await requireStudent();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .update({ calendar_token: randomUUID() })
    .eq("id", profile.id)
    .select("calendar_token")
    .single();
  if (error || !data) return { ok: false, message: "Não foi possível gerar um novo link. Tente de novo." };
  revalidatePath("/", "layout");
  return { ok: true, token: data.calendar_token };
}

