"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { audit } from "@/lib/audit";
import { requireStaff, requireStudent } from "@/lib/auth/guards";
import { zonedToUtcIso } from "@/lib/calendar/dates";
import { APP_TIMEZONE } from "@/lib/env";
import { fieldErrorsFrom, type ActionState } from "@/lib/forms";
import { runOnce } from "@/lib/idempotency";
import { MEETING_KIND_LABEL, MEETING_KINDS, MEETING_STATUSES } from "@/lib/meetings";
import { getActiveSemester } from "@/lib/semesters";
import { createClient } from "@/lib/supabase/server";

// Reuniões e assembleias: pauta (alunos sugerem, a representação decide) e ata publicada.

const optional = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Máximo de ${max} caracteres.`)
    .transform((v) => (v === "" ? null : v));

const uuid = z.uuid();
const str = (fd: FormData, k: string) => {
  const v = fd.get(k);
  return typeof v === "string" ? v : "";
};

function refresh() {
  revalidatePath("/", "layout");
}

// ----- Aluno -----------------------------------------------------------------

const suggestSchema = z.object({
  meeting_id: uuid,
  title: z.string().trim().min(3, "Escreva o assunto em poucas palavras.").max(160, "Máximo de 160 caracteres."),
  description: optional(1000),
});

export async function suggestAgendaItem(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const profile = await requireStudent();
  return runOnce(`agenda-suggest:${profile.id}`, formData, async () => {
    const parsed = suggestSchema.safeParse({
      meeting_id: str(formData, "meeting_id"),
      title: str(formData, "title"),
      description: str(formData, "description"),
    });
    if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), message: "Revise a sugestão." };
    const supabase = await createClient();
    const { error } = await supabase.from("meeting_agenda_items").insert({ ...parsed.data, proposed_by: profile.id });
    if (error) {
      if (error.message.includes("Limite")) return { message: "Você já mandou 3 sugestões hoje. Tente amanhã." };
      if (error.code === "42501") return { message: "Essa reunião não está mais recebendo sugestões." };
      return { message: "Não foi possível enviar a sugestão." };
    }
    refresh();
    return { ok: true, message: "Sugestão enviada. A turma já pode apoiar." };
  });
}

export async function withdrawSuggestion(itemId: string): Promise<ActionState> {
  const profile = await requireStudent();
  const id = uuid.safeParse(itemId);
  if (!id.success) return { message: "Item inválido." };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("meeting_agenda_items")
    .delete()
    .eq("id", id.data)
    .eq("proposed_by", profile.id)
    .eq("status", "sugerido")
    .select("id");
  if (error || !data?.length) return { message: "Não foi possível retirar a sugestão." };
  refresh();
  return { ok: true, message: "Sugestão retirada." };
}

export async function setItemSupport(itemId: string, support: boolean): Promise<ActionState> {
  const profile = await requireStudent();
  const id = uuid.safeParse(itemId);
  if (!id.success) return { message: "Item inválido." };
  const supabase = await createClient();
  const { error } = support
    ? await supabase.from("meeting_item_supports").upsert({ item_id: id.data, student_id: profile.id }, { ignoreDuplicates: true })
    : await supabase.from("meeting_item_supports").delete().eq("item_id", id.data).eq("student_id", profile.id);
  if (error) return { message: "Não foi possível registrar o apoio." };
  return { ok: true };
}

// ----- Representação: reunião ------------------------------------------------

const meetingSchema = z.object({
  id: z
    .string()
    .transform((v) => (v === "" ? null : v))
    .pipe(uuid.nullable()),
  kind: z.enum(MEETING_KINDS, "Escolha o tipo."),
  title: z.string().trim().min(3, "Dê um título curto.").max(120, "Máximo de 120 caracteres."),
  description: optional(2000),
  location: optional(200),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Escolha a data."),
  time: z.string().regex(/^\d{2}:\d{2}$/, "Escolha o horário."),
  suggestions_open: z.boolean(),
  add_to_calendar: z.boolean(),
});

export async function saveMeeting(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const staff = await requireStaff();
  return runOnce(`meeting-save:${staff.id}`, formData, async () => {
    const parsed = meetingSchema.safeParse({
      id: str(formData, "id"),
      kind: str(formData, "kind"),
      title: str(formData, "title"),
      description: str(formData, "description"),
      location: str(formData, "location"),
      date: str(formData, "date"),
      time: str(formData, "time"),
      suggestions_open: formData.get("suggestions_open") === "on",
      add_to_calendar: formData.get("add_to_calendar") === "on",
    });
    if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), message: "Revise os campos." };
    const { id, date, time, add_to_calendar, ...rest } = parsed.data;
    const starts_at = zonedToUtcIso(date, time, APP_TIMEZONE);
    const supabase = await createClient();

    const eventFields = {
      kind: "outro" as const,
      title: `${MEETING_KIND_LABEL[rest.kind]}: ${rest.title}`.slice(0, 200),
      description: rest.description,
      location: rest.location,
      starts_at,
    };

    if (id) {
      const { data: current } = await supabase.from("meetings").select("semester_id, calendar_event_id").eq("id", id).maybeSingle();
      if (!current) return { message: "Reunião não encontrada." };
      let calendar_event_id = current.calendar_event_id;
      if (calendar_event_id) {
        if (add_to_calendar) await supabase.from("calendar_events").update(eventFields).eq("id", calendar_event_id);
        else {
          await supabase.from("calendar_events").delete().eq("id", calendar_event_id);
          calendar_event_id = null;
        }
      } else if (add_to_calendar) {
        const { data: ev } = await supabase
          .from("calendar_events")
          .insert({ ...eventFields, semester_id: current.semester_id, created_by: staff.id })
          .select("id")
          .single();
        calendar_event_id = ev?.id ?? null;
      }
      const { error } = await supabase.from("meetings").update({ ...rest, starts_at, calendar_event_id }).eq("id", id);
      if (error) return { message: "Não foi possível salvar a reunião." };
      await audit(staff.id, "meeting.update", "meeting", id, { title: rest.title });
      refresh();
      return { ok: true, message: "Reunião atualizada." };
    }

    const semester = await getActiveSemester();
    if (!semester) return { message: "Nenhum semestre ativo." };
    let calendar_event_id: string | null = null;
    if (add_to_calendar) {
      const { data: ev } = await supabase
        .from("calendar_events")
        .insert({ ...eventFields, semester_id: semester.id, created_by: staff.id })
        .select("id")
        .single();
      calendar_event_id = ev?.id ?? null;
    }
    const { data, error } = await supabase
      .from("meetings")
      .insert({ ...rest, starts_at, calendar_event_id, semester_id: semester.id, created_by: staff.id })
      .select("id")
      .single();
    if (error) {
      if (calendar_event_id) await supabase.from("calendar_events").delete().eq("id", calendar_event_id);
      return { message: "Não foi possível criar a reunião." };
    }
    await audit(staff.id, "meeting.create", "meeting", data.id, { title: rest.title });
    refresh();
    redirect(`/admin/reunioes/${data.id}?nova=1`);
  });
}

export async function setMeetingStatus(meetingId: string, status: string): Promise<ActionState> {
  const staff = await requireStaff();
  const id = uuid.safeParse(meetingId);
  const st = z.enum(MEETING_STATUSES).safeParse(status);
  if (!id.success || !st.success) return { message: "Pedido inválido." };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("meetings")
    .update({ status: st.data, ...(st.data !== "agendada" ? { suggestions_open: false } : {}) })
    .eq("id", id.data)
    .select("calendar_event_id");
  if (error || !data?.length) return { message: "Não foi possível mudar o status." };
  const eventId = data[0].calendar_event_id;
  if (eventId) {
    await supabase
      .from("calendar_events")
      .update({ canceled_at: st.data === "cancelada" ? new Date().toISOString() : null })
      .eq("id", eventId);
  }
  await audit(staff.id, "meeting.status", "meeting", id.data, { status: st.data });
  refresh();
  return {
    ok: true,
    message: st.data === "cancelada" ? "Reunião cancelada." : st.data === "realizada" ? "Marcada como realizada." : "Reunião reaberta.",
  };
}

export async function setSuggestionsOpen(meetingId: string, open: boolean): Promise<ActionState> {
  const staff = await requireStaff();
  const id = uuid.safeParse(meetingId);
  if (!id.success) return { message: "Reunião inválida." };
  const supabase = await createClient();
  const { data, error } = await supabase.from("meetings").update({ suggestions_open: open }).eq("id", id.data).select("id");
  if (error || !data?.length) return { message: "Não foi possível atualizar." };
  await audit(staff.id, open ? "meeting.suggestions_open" : "meeting.suggestions_close", "meeting", id.data);
  refresh();
  return { ok: true, message: open ? "Sugestões abertas para a turma." : "Sugestões encerradas." };
}

export async function deleteMeeting(meetingId: string): Promise<ActionState> {
  const staff = await requireStaff();
  const id = uuid.safeParse(meetingId);
  if (!id.success) return { message: "Reunião inválida." };
  const supabase = await createClient();
  const { data: minutes } = await supabase.from("meeting_minutes").select("file_path").eq("meeting_id", id.data).maybeSingle();
  const { data, error } = await supabase.from("meetings").delete().eq("id", id.data).select("title, calendar_event_id");
  if (error || !data?.length) return { message: "Não foi possível excluir." };
  if (data[0].calendar_event_id) await supabase.from("calendar_events").delete().eq("id", data[0].calendar_event_id);
  if (minutes?.file_path) await supabase.storage.from("atas").remove([minutes.file_path]);
  await audit(staff.id, "meeting.delete", "meeting", id.data, { title: data[0].title });
  refresh();
  return { ok: true, message: "Reunião excluída." };
}

// ----- Representação: pauta --------------------------------------------------

const itemSchema = z.object({
  meeting_id: uuid,
  title: z.string().trim().min(3, "Escreva o assunto.").max(160, "Máximo de 160 caracteres."),
  description: optional(1000),
});

export async function addAgendaItem(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const staff = await requireStaff();
  return runOnce(`agenda-add:${staff.id}`, formData, async () => {
    const parsed = itemSchema.safeParse({
      meeting_id: str(formData, "meeting_id"),
      title: str(formData, "title"),
      description: str(formData, "description"),
    });
    if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), message: "Revise o item." };
    const supabase = await createClient();
    const { data: last } = await supabase
      .from("meeting_agenda_items")
      .select("sort_order")
      .eq("meeting_id", parsed.data.meeting_id)
      .order("sort_order", { ascending: false })
      .limit(1)
      .maybeSingle();
    const { error } = await supabase.from("meeting_agenda_items").insert({
      ...parsed.data,
      status: "pauta",
      origin: "representacao",
      proposed_by: staff.id,
      sort_order: (last?.sort_order ?? 0) + 1,
    });
    if (error) return { message: "Não foi possível adicionar o item." };
    refresh();
    return { ok: true, message: "Item adicionado à pauta." };
  });
}

/** Aceitar na pauta, recusar (com motivo) ou devolver para sugestão. */
export async function reviewAgendaItem(itemId: string, decision: "pauta" | "recusado" | "sugerido", note?: string): Promise<ActionState> {
  const staff = await requireStaff();
  const id = uuid.safeParse(itemId);
  const dec = z.enum(["pauta", "recusado", "sugerido"]).safeParse(decision);
  const n = optional(500).safeParse(note ?? "");
  if (!id.success || !dec.success || !n.success) return { message: "Pedido inválido." };
  const supabase = await createClient();
  let sort_order: number | undefined;
  if (dec.data === "pauta") {
    const { data: item } = await supabase.from("meeting_agenda_items").select("meeting_id").eq("id", id.data).maybeSingle();
    if (!item) return { message: "Item não encontrado." };
    const { data: last } = await supabase
      .from("meeting_agenda_items")
      .select("sort_order")
      .eq("meeting_id", item.meeting_id)
      .eq("status", "pauta")
      .order("sort_order", { ascending: false })
      .limit(1)
      .maybeSingle();
    sort_order = (last?.sort_order ?? 0) + 1;
  }
  const { data, error } = await supabase
    .from("meeting_agenda_items")
    .update({ status: dec.data, staff_note: dec.data === "recusado" ? n.data : null, ...(sort_order ? { sort_order } : {}) })
    .eq("id", id.data)
    .select("id");
  if (error || !data?.length) return { message: "Não foi possível atualizar o item." };
  await audit(staff.id, `agenda.${dec.data}`, "meeting_agenda_item", id.data);
  refresh();
  return {
    ok: true,
    message: dec.data === "pauta" ? "Entrou na pauta." : dec.data === "recusado" ? "Item deixado de fora." : "Voltou para sugestões.",
  };
}

export async function moveAgendaItem(itemId: string, direction: "up" | "down"): Promise<ActionState> {
  await requireStaff();
  const id = uuid.safeParse(itemId);
  if (!id.success) return { message: "Item inválido." };
  const supabase = await createClient();
  const { data: item } = await supabase.from("meeting_agenda_items").select("id, meeting_id, sort_order").eq("id", id.data).maybeSingle();
  if (!item) return { message: "Item não encontrado." };
  const { data: items } = await supabase
    .from("meeting_agenda_items")
    .select("id, sort_order")
    .eq("meeting_id", item.meeting_id)
    .eq("status", "pauta")
    .order("sort_order")
    .order("created_at");
  const list = items ?? [];
  const idx = list.findIndex((i) => i.id === item.id);
  const swap = direction === "up" ? idx - 1 : idx + 1;
  if (idx < 0 || swap < 0 || swap >= list.length) return { ok: true };
  [list[idx], list[swap]] = [list[swap], list[idx]];
  // Renumera tudo (resolve empates antigos de sort_order).
  await Promise.all(list.map((i, n) => supabase.from("meeting_agenda_items").update({ sort_order: n + 1 }).eq("id", i.id)));
  refresh();
  return { ok: true };
}

export async function deleteAgendaItem(itemId: string): Promise<ActionState> {
  const staff = await requireStaff();
  const id = uuid.safeParse(itemId);
  if (!id.success) return { message: "Item inválido." };
  const supabase = await createClient();
  const { data, error } = await supabase.from("meeting_agenda_items").delete().eq("id", id.data).select("title");
  if (error || !data?.length) return { message: "Não foi possível excluir." };
  await audit(staff.id, "agenda.delete", "meeting_agenda_item", id.data, { title: data[0].title });
  refresh();
  return { ok: true, message: "Item excluído." };
}

// ----- Representação: ata ----------------------------------------------------

const minutesSchema = z.object({
  meeting_id: uuid,
  body: z.string().trim().max(20000, "A ata passou de 20 mil caracteres."),
  attendees_count: z
    .string()
    .trim()
    .transform((v) => (v === "" ? null : Number(v)))
    .pipe(z.number().int("Use um número inteiro.").min(0).max(1000).nullable()),
  intent: z.enum(["draft", "publish", "unpublish"]),
});

export async function saveMinutes(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const staff = await requireStaff();
  return runOnce(`minutes:${staff.id}`, formData, async () => {
    const parsed = minutesSchema.safeParse({
      meeting_id: str(formData, "meeting_id"),
      body: str(formData, "body"),
      attendees_count: str(formData, "attendees_count"),
      intent: str(formData, "intent") || "draft",
    });
    if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), message: "Revise a ata." };
    const { meeting_id, body, attendees_count, intent } = parsed.data;
    const supabase = await createClient();

    // Arquivo da ata (opcional): já subiu pelo navegador para o bucket 'atas'.
    const newPath = str(formData, "file_path") || null;
    if (newPath && !newPath.startsWith(`${meeting_id}/`)) return { message: "Arquivo inválido." };
    const { data: current } = await supabase
      .from("meeting_minutes")
      .select("file_path, file_name, published_at")
      .eq("meeting_id", meeting_id)
      .maybeSingle();
    const removeFile = formData.get("remove_file") === "on";
    let file_path = current?.file_path ?? null;
    let file_name = current?.file_name ?? null;
    const oldPath = file_path;
    if (newPath) {
      file_path = newPath;
      file_name = (str(formData, "file_name") || "ata").slice(0, 200);
    } else if (removeFile) {
      file_path = null;
      file_name = null;
    }

    // Resultado de cada item da pauta (campo outcome_<id>).
    const outcomes: { id: string; outcome: string | null }[] = [];
    for (const [key, value] of formData.entries()) {
      if (!key.startsWith("outcome_") || typeof value !== "string") continue;
      const id = uuid.safeParse(key.slice("outcome_".length));
      if (!id.success) continue;
      const text = value.trim().slice(0, 2000);
      outcomes.push({ id: id.data, outcome: text === "" ? null : text });
    }

    if (intent === "publish" && body.length < 10 && outcomes.every((o) => !o.outcome) && !file_path) {
      return { message: "Escreva a ata, o resultado de algum item ou anexe o arquivo antes de publicar." };
    }

    const published_at =
      intent === "publish" ? (current?.published_at ?? new Date().toISOString()) : intent === "unpublish" ? null : (current?.published_at ?? null);

    const { error } = await supabase
      .from("meeting_minutes")
      .upsert({ meeting_id, body, attendees_count, file_path, file_name, published_at, updated_by: staff.id });
    if (error) return { message: "Não foi possível salvar a ata." };
    await Promise.all(
      outcomes.map((o) => supabase.from("meeting_agenda_items").update({ outcome: o.outcome }).eq("id", o.id).eq("meeting_id", meeting_id)),
    );
    if (oldPath && oldPath !== file_path) await supabase.storage.from("atas").remove([oldPath]);
    if (intent === "publish") {
      await supabase.from("meetings").update({ status: "realizada", suggestions_open: false }).eq("id", meeting_id).eq("status", "agendada");
    }
    await audit(staff.id, `minutes.${intent}`, "meeting", meeting_id);
    refresh();
    return {
      ok: true,
      message:
        intent === "publish"
          ? current?.published_at
            ? "Ata atualizada. A turma já vê a versão nova."
            : "Ata publicada. A turma já pode ler."
          : intent === "unpublish"
            ? "Ata despublicada. Voltou a ser rascunho."
            : "Rascunho salvo. Só a representação vê.",
    };
  });
}
