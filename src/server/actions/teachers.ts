"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { audit } from "@/lib/audit";
import { getCurrentProfile, requireStaff, requireTeacher } from "@/lib/auth/guards";
import { zonedToUtcIso } from "@/lib/calendar/dates";
import { APP_TIMEZONE } from "@/lib/env";
import { fieldErrorsFrom, type ActionState } from "@/lib/forms";
import { runOnce } from "@/lib/idempotency";
import { getActiveSemester } from "@/lib/semesters";
import { createClient } from "@/lib/supabase/server";
import { TEACHER_EVENT_KINDS, TEACHER_NOTES_PER_DAY, TEACHER_TITLES } from "@/lib/teachers";

// Server Actions são endpoints públicos: toda action confere o papel de novo.
// A RLS garante o resto: professor só escreve nas matérias que dá (teaches_subject).

function revalidateTeacherContent() {
  revalidatePath("/professor", "layout");
  revalidatePath("/admin/professores");
  revalidatePath("/admin/avisos");
  revalidatePath("/[semestre]", "layout");
}

// ---------------------------------------------------------------------
// Cadastro
// ---------------------------------------------------------------------

const registerSchema = z.object({
  title: z.enum(TEACHER_TITLES, "Escolha como prefere ser chamado(a)."),
  full_name: z.string().trim().min(5, "Escreva o nome completo.").max(120, "Nome muito longo."),
  display_name: z.string().trim().max(40, "Máximo de 40 letras."),
  subject_ids: z.array(z.uuid()).max(12),
  note: z.string().trim().max(500, "Máximo de 500 caracteres."),
  consent: z.literal(true, "Para continuar, aceite os termos."),
});

export async function registerTeacher(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login?next=/professor");

  const parsed = registerSchema.safeParse({
    title: formData.get("title"),
    full_name: formData.get("full_name") ?? "",
    display_name: formData.get("display_name") ?? "",
    subject_ids: formData.getAll("subject_ids"),
    note: formData.get("note") ?? "",
    consent: formData.get("consent") === "on",
  });
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), message: "Confira os campos destacados." };
  const v = parsed.data;

  const supabase = await createClient();
  const { error } = await supabase.rpc("register_teacher", {
    p_full_name: v.full_name,
    p_display_name: v.display_name,
    p_title: v.title,
    p_note: v.note,
    p_subject_ids: [...new Set(v.subject_ids)],
  });
  if (error) {
    return {
      message: error.message.includes("já tem cadastro")
        ? "Esta conta já está cadastrada como aluno. Entre com outro e-mail para criar o cadastro de professor."
        : "Não foi possível enviar o cadastro. Tente de novo.",
    };
  }
  await audit(profile.id, "teacher.register", "teacher", profile.id, { subjects: v.subject_ids.length });
  revalidatePath("/admin", "layout");
  redirect("/professor");
}

// ---------------------------------------------------------------------
// Recados
// ---------------------------------------------------------------------

const noteSchema = z.object({
  id: z.uuid(),
  subject_id: z.uuid("Escolha a matéria."),
  title: z.string().trim().min(3, "Dê um título com pelo menos 3 letras.").max(140, "Título muito longo (máx. 140)."),
  body: z
    .string()
    .transform((v) => v.replace(/\r\n/g, "\n").trim())
    .pipe(z.string().min(1, "Escreva o recado.").max(4000, "Recado muito longo (máx. 4.000 caracteres).")),
  is_urgent: z.boolean(),
  send_whatsapp: z.boolean(),
});

export async function saveTeacherNote(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const teacher = await requireTeacher();
  const result = await runOnce(`teacher-note:${teacher.id}`, formData, () => persistNote(teacher.id, formData));
  if (result.ok) redirect("/professor?feito=recado");
  return result;
}

async function persistNote(teacherId: string, formData: FormData): Promise<ActionState> {
  const parsed = noteSchema.safeParse({
    id: formData.get("id"),
    subject_id: formData.get("subject_id") ?? "",
    title: formData.get("title") ?? "",
    body: formData.get("body") ?? "",
    is_urgent: formData.get("is_urgent") === "on",
    send_whatsapp: formData.get("send_whatsapp") === "on",
  });
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), message: "Confira os campos destacados." };
  const v = parsed.data;
  const supabase = await createClient();

  const [{ data: subject }, { data: existing }] = await Promise.all([
    supabase.from("subjects").select("id, semester_id").eq("id", v.subject_id).maybeSingle(),
    supabase.from("announcements").select("id, created_by, published_at, send_whatsapp").eq("id", v.id).maybeSingle(),
  ]);
  if (!subject) return { fieldErrors: { subject_id: "Matéria não encontrada." } };
  if (existing && existing.created_by !== teacherId) return { message: "Este recado não é seu." };

  if (!existing) {
    const since = new Date(Date.now() - 24 * 3600_000).toISOString();
    const { count } = await supabase
      .from("announcements")
      .select("id", { count: "exact", head: true })
      .eq("created_by", teacherId)
      .gte("created_at", since);
    if ((count ?? 0) >= TEACHER_NOTES_PER_DAY) {
      return { message: `Você já mandou ${TEACHER_NOTES_PER_DAY} recados nas últimas 24 horas. Tente de novo amanhã.` };
    }
  }

  const { error } = await supabase.from("announcements").upsert({
    id: v.id,
    semester_id: subject.semester_id,
    subject_id: subject.id,
    title: v.title,
    body_md: v.body,
    audience: "all",
    is_urgent: v.is_urgent,
    is_official: false,
    pinned: false,
    // Editar não manda de novo para o grupo; só o primeiro envio conta.
    send_whatsapp: existing ? existing.send_whatsapp : v.send_whatsapp,
    send_email: false,
    status: "published",
    published_at: existing?.published_at ?? new Date().toISOString(),
    created_by: teacherId,
  });
  if (error) return { message: "Não foi possível publicar o recado. Tente de novo." };

  await audit(teacherId, existing ? "teacher.note.update" : "teacher.note.publish", "announcement", v.id, {
    subject: subject.id,
    urgent: v.is_urgent,
  });
  revalidateTeacherContent();
  return { ok: true };
}

/** Tira o recado do ar (fica arquivado; o histórico não some). */
export async function archiveTeacherNote(formData: FormData) {
  const teacher = await requireTeacher();
  const id = z.uuid().parse(formData.get("id"));
  const supabase = await createClient();
  const { error } = await supabase
    .from("announcements")
    .update({ status: "archived" })
    .eq("id", id)
    .eq("created_by", teacher.id);
  if (!error) await audit(teacher.id, "teacher.note.archive", "announcement", id);
  revalidateTeacherContent();
  redirect("/professor?feito=removido");
}

// ---------------------------------------------------------------------
// Datas (prova, entrega, aula extra)
// ---------------------------------------------------------------------

const eventSchema = z.object({
  id: z.uuid(),
  subject_id: z.uuid("Escolha a matéria."),
  kind: z.enum(TEACHER_EVENT_KINDS, "Escolha o tipo."),
  title: z.string().trim().min(2, "Dê um título.").max(120, "Máximo de 120 caracteres."),
  date: z.iso.date("Escolha o dia."),
  time: z
    .string()
    .transform((v) => (v === "" ? null : v))
    .pipe(z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Hora inválida.").nullable()),
  location: z
    .string()
    .trim()
    .max(120, "Máximo de 120 caracteres.")
    .transform((v) => v || null),
  description: z
    .string()
    .trim()
    .max(2000, "Máximo de 2.000 caracteres.")
    .transform((v) => v || null),
});

export async function saveTeacherEvent(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const teacher = await requireTeacher();
  const result = await runOnce(`teacher-event:${teacher.id}`, formData, () => persistEvent(teacher.id, formData));
  if (result.ok) redirect("/professor?feito=data");
  return result;
}

async function persistEvent(teacherId: string, formData: FormData): Promise<ActionState> {
  const parsed = eventSchema.safeParse({
    id: formData.get("id"),
    subject_id: formData.get("subject_id") ?? "",
    kind: formData.get("kind"),
    title: formData.get("title") ?? "",
    date: formData.get("date") ?? "",
    time: formData.get("time") ?? "",
    location: formData.get("location") ?? "",
    description: formData.get("description") ?? "",
  });
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), message: "Confira os campos destacados." };
  const v = parsed.data;
  const supabase = await createClient();

  const [{ data: subject }, { data: existing }] = await Promise.all([
    supabase.from("subjects").select("id, semester_id").eq("id", v.subject_id).maybeSingle(),
    supabase.from("calendar_events").select("id, created_by").eq("id", v.id).maybeSingle(),
  ]);
  if (!subject) return { fieldErrors: { subject_id: "Matéria não encontrada." } };
  if (existing && existing.created_by !== teacherId) return { message: "Esta data não é sua." };

  const values = {
    semester_id: subject.semester_id,
    subject_id: subject.id,
    kind: v.kind,
    title: v.title,
    description: v.description,
    location: v.location,
    all_day: !v.time,
    starts_at: zonedToUtcIso(v.date, v.time ?? "00:00", APP_TIMEZONE),
    ends_at: null,
    practical_group_id: null,
  };

  const { error } = existing
    ? await supabase.from("calendar_events").update(values).eq("id", v.id)
    : await supabase.from("calendar_events").insert({ ...values, id: v.id, created_by: teacherId });
  if (error) return { message: "Não foi possível salvar a data. Tente de novo." };

  await audit(teacherId, existing ? "teacher.event.update" : "teacher.event.create", "calendar_event", v.id, {
    kind: v.kind,
    title: v.title,
  });
  revalidateTeacherContent();
  return { ok: true };
}

/** Cancela a data (continua no calendário de quem assinou, marcada como cancelada). */
export async function cancelTeacherEvent(formData: FormData) {
  const teacher = await requireTeacher();
  const id = z.uuid().parse(formData.get("id"));
  const supabase = await createClient();
  const { error } = await supabase
    .from("calendar_events")
    .update({ canceled_at: new Date().toISOString() })
    .eq("id", id)
    .eq("created_by", teacher.id);
  if (!error) await audit(teacher.id, "teacher.event.cancel", "calendar_event", id);
  revalidateTeacherContent();
  redirect("/professor?feito=cancelada");
}

// ---------------------------------------------------------------------
// Minhas matérias (semestre ativo)
// ---------------------------------------------------------------------

export async function updateMySubjects(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const teacher = await requireTeacher();
  const ids = z.array(z.uuid()).max(12).safeParse(formData.getAll("subject_ids"));
  if (!ids.success) return { message: "Seleção inválida." };
  const semester = await getActiveSemester();
  if (!semester) return { message: "Nenhum semestre ativo." };

  const supabase = await createClient();
  const { data: subjects } = await supabase.from("subjects").select("id").eq("semester_id", semester.id);
  const semesterIds = new Set((subjects ?? []).map((s) => s.id));
  const wanted = new Set(ids.data.filter((id) => semesterIds.has(id)));

  const { data: current } = await supabase.from("teacher_subjects").select("subject_id").eq("teacher_id", teacher.id);
  const have = new Set((current ?? []).map((r) => r.subject_id).filter((id) => semesterIds.has(id)));
  const toAdd = [...wanted].filter((id) => !have.has(id));
  const toRemove = [...have].filter((id) => !wanted.has(id));

  if (toRemove.length) {
    await supabase.from("teacher_subjects").delete().eq("teacher_id", teacher.id).in("subject_id", toRemove);
  }
  if (toAdd.length) {
    const { error } = await supabase
      .from("teacher_subjects")
      .insert(toAdd.map((subject_id) => ({ teacher_id: teacher.id, subject_id })));
    if (error) return { message: "Não foi possível salvar. Tente de novo." };
  }
  await audit(teacher.id, "teacher.subjects", "teacher", teacher.id, { added: toAdd, removed: toRemove });
  revalidateTeacherContent();
  return { ok: true, message: "Matérias salvas." };
}

// ---------------------------------------------------------------------
// Representação: aprovar, recusar, bloquear
// ---------------------------------------------------------------------

const STATUS_BY_ACTION = {
  approve: "approved",
  reject: "rejected",
  block: "blocked",
  restore: "approved",
} as const;

export async function setTeacherStatus(formData: FormData) {
  const staff = await requireStaff();
  const id = z.uuid().parse(formData.get("id"));
  const action = z.enum(["approve", "reject", "block", "restore"]).parse(formData.get("action"));
  const status = STATUS_BY_ACTION[action];

  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({
      status,
      approved_at: status === "approved" ? new Date().toISOString() : null,
      approved_by: status === "approved" ? staff.id : null,
    })
    .eq("id", id)
    .eq("role", "teacher");
  if (!error) await audit(staff.id, `teacher.${action}`, "teacher", id);
  revalidateTeacherContent();
  revalidatePath("/admin", "layout");
}

/** Representação tira uma matéria do professor (ex.: pediu matéria que não é dele). */
export async function removeTeacherSubject(formData: FormData) {
  const staff = await requireStaff();
  const teacherId = z.uuid().parse(formData.get("teacher_id"));
  const subjectId = z.uuid().parse(formData.get("subject_id"));
  const supabase = await createClient();
  const { error } = await supabase
    .from("teacher_subjects")
    .delete()
    .eq("teacher_id", teacherId)
    .eq("subject_id", subjectId);
  if (!error) await audit(staff.id, "teacher.subject.remove", "teacher", teacherId, { subject: subjectId });
  revalidateTeacherContent();
}
