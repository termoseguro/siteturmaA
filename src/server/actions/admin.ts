"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { audit } from "@/lib/audit";
import { requireAdmin, requireStaff } from "@/lib/auth/guards";
import { fieldErrorsFrom, type ActionState } from "@/lib/forms";
import { createClient } from "@/lib/supabase/server";

// Toda action do painel confere o papel de novo: Server Actions são endpoints públicos.

const idSchema = z.uuid();

// ---------- Idempotência (clique duplo) ----------
// Formulários que criam coisas mandam um `idempotency_key` gerado no navegador
// (ver src/components/admin/use-idempotent-action.ts). Repetições com a mesma chave
// em até 2 minutos recebem a mesma resposta, sem criar de novo. Memória do processo:
// simples de propósito; em serverless cada instância tem a sua, e para o clique
// duplo isso basta (os índices únicos do banco seguram o resto).

const IDEMPOTENCY_TTL_MS = 2 * 60_000;
const recentSubmissions = new Map<string, { at: number; result: Promise<ActionState> }>();

async function runOnce(scope: string, formData: FormData, run: () => Promise<ActionState>): Promise<ActionState> {
  const key = z.uuid().safeParse(formData.get("idempotency_key"));
  if (!key.success) return run();

  const now = Date.now();
  for (const [k, v] of recentSubmissions) if (now - v.at > IDEMPOTENCY_TTL_MS) recentSubmissions.delete(k);

  const id = `${scope}:${key.data}`;
  const existing = recentSubmissions.get(id);
  if (existing) return existing.result;

  const result = run();
  recentSubmissions.set(id, { at: now, result });
  const settled = await result.catch((e: unknown) => {
    recentSubmissions.delete(id);
    throw e;
  });
  if (!settled.ok) recentSubmissions.delete(id); // erro de validação: deixa tentar de novo
  return settled;
}

// ---------- Alunos ----------

export async function setStudentStatus(formData: FormData) {
  const staff = await requireStaff();
  const id = idSchema.parse(formData.get("student_id"));
  const status = z.enum(["approved", "rejected", "blocked", "pending"]).parse(formData.get("status"));
  if (id === staff.id) return; // ninguém muda o próprio status

  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({
      status,
      approved_at: status === "approved" ? new Date().toISOString() : null,
      approved_by: status === "approved" ? staff.id : null,
    })
    .eq("id", id);
  if (!error) await audit(staff.id, `student.${status}`, "profile", id);
  revalidatePath("/admin", "layout");
}

export async function setStudentGroup(formData: FormData) {
  const staff = await requireStaff();
  const studentId = idSchema.parse(formData.get("student_id"));
  const semesterId = idSchema.parse(formData.get("semester_id"));
  const groupRaw = formData.get("practical_group_id");
  const groupId = groupRaw ? idSchema.parse(groupRaw) : null;

  const supabase = await createClient();
  const { error } = await supabase
    .from("semester_members")
    .upsert({ semester_id: semesterId, student_id: studentId, practical_group_id: groupId });
  if (!error) await audit(staff.id, "student.group", "profile", studentId, { groupId });
  revalidatePath("/admin/alunos");
}

// ---------- Semestres ----------

const semesterSchema = z
  .object({
    code: z
      .string()
      .trim()
      .toLowerCase()
      .regex(/^[0-9]{1,2}[a-z]$/, "Use número + letra, ex.: 2a."),
    label: z.string().trim().min(3, "Dê um nome, ex.: 2º semestre — 2027.2").max(80),
    starts_on: z.iso.date("Data inválida."),
    ends_on: z.iso.date("Data inválida."),
  })
  .refine((s) => s.ends_on > s.starts_on, { path: ["ends_on"], message: "O fim precisa ser depois do início." });

export async function createSemester(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const staff = await requireAdmin();
  return runOnce(`semester:${staff.id}`, formData, () => insertSemester(staff.id, formData));
}

async function insertSemester(staffId: string, formData: FormData): Promise<ActionState> {
  const parsed = semesterSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error) };

  const supabase = await createClient();
  const { data, error } = await supabase.from("semesters").insert(parsed.data).select("id").single();
  if (error) {
    return error.code === "23505"
      ? { fieldErrors: { code: "Já existe um semestre com esse código." } }
      : { message: "Não foi possível criar o semestre." };
  }
  await audit(staffId, "semester.create", "semester", data.id, parsed.data);
  revalidatePath("/admin/semestres");
  return { ok: true, message: "Semestre criado. Adicione os grupos práticos e ative quando começar." };
}

export async function activateSemester(formData: FormData) {
  const staff = await requireAdmin();
  const id = idSchema.parse(formData.get("semester_id"));
  const supabase = await createClient();
  // Só pode haver um ativo (índice único): desliga todos e liga o escolhido.
  await supabase.from("semesters").update({ is_active: false }).eq("is_active", true);
  const { error } = await supabase.from("semesters").update({ is_active: true }).eq("id", id);
  if (!error) await audit(staff.id, "semester.activate", "semester", id);
  revalidatePath("/", "layout");
}

const groupSchema = z.object({
  semester_id: z.uuid(),
  name: z.string().trim().min(1, "Dê um nome ao grupo.").max(40),
});

export async function addGroup(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const staff = await requireAdmin();
  return runOnce(`group:${staff.id}`, formData, () => insertGroup(staff.id, formData));
}

async function insertGroup(staffId: string, formData: FormData): Promise<ActionState> {
  const parsed = groupSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error) };

  const supabase = await createClient();
  const { count } = await supabase
    .from("practical_groups")
    .select("id", { count: "exact", head: true })
    .eq("semester_id", parsed.data.semester_id);
  const { error } = await supabase
    .from("practical_groups")
    .insert({ ...parsed.data, sort_order: (count ?? 0) + 1 });
  if (error) {
    return error.code === "23505"
      ? { fieldErrors: { name: "Já existe um grupo com esse nome." } }
      : { message: "Não foi possível criar o grupo." };
  }
  await audit(staffId, "group.create", "semester", parsed.data.semester_id, { name: parsed.data.name });
  revalidatePath("/admin/semestres");
  return { ok: true };
}

export async function removeGroup(formData: FormData) {
  const staff = await requireAdmin();
  const id = idSchema.parse(formData.get("group_id"));
  const supabase = await createClient();
  // Alunos do grupo ficam sem grupo (on delete set null), não são apagados.
  const { error } = await supabase.from("practical_groups").delete().eq("id", id);
  if (!error) await audit(staff.id, "group.delete", "practical_group", id);
  revalidatePath("/admin/semestres");
}

// ---------- Convites ----------

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // sem 0/O e 1/I para não confundir

function generateCode(length = 8): string {
  const bytes = randomBytes(length);
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("");
}

const inviteSchema = z.object({
  semester_id: z.uuid(),
  practical_group_id: z
    .string()
    .transform((v) => (v === "" ? null : v))
    .pipe(z.uuid().nullable()),
  max_uses: z
    .string()
    .transform((v) => (v === "" ? null : Number(v)))
    .pipe(z.number().int().min(1).max(500).nullable()),
  expires_days: z
    .string()
    .transform((v) => (v === "" ? null : Number(v)))
    .pipe(z.number().int().min(1).max(365).nullable()),
  auto_approve: z.boolean(),
});

export async function createInvite(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const staff = await requireStaff();
  return runOnce(`invite:${staff.id}`, formData, () => insertInvite(staff.id, formData));
}

async function insertInvite(staffId: string, formData: FormData): Promise<ActionState> {
  const parsed = inviteSchema.safeParse({
    semester_id: formData.get("semester_id") ?? "",
    practical_group_id: formData.get("practical_group_id") ?? "",
    max_uses: formData.get("max_uses") ?? "",
    expires_days: formData.get("expires_days") ?? "",
    auto_approve: formData.get("auto_approve") === "on",
  });
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error) };
  const { expires_days, ...rest } = parsed.data;

  const supabase = await createClient();
  const code = generateCode();
  const { error } = await supabase.from("invite_codes").insert({
    ...rest,
    code,
    created_by: staffId,
    expires_at: expires_days ? new Date(Date.now() + expires_days * 86400_000).toISOString() : null,
  });
  if (error) return { message: "Não foi possível criar o convite. Tente de novo." };
  await audit(staffId, "invite.create", "invite_code", code);
  revalidatePath("/admin/convites");
  return { ok: true, message: `Convite criado: ${code}` };
}

export async function revokeInvite(formData: FormData) {
  const staff = await requireStaff();
  const id = idSchema.parse(formData.get("invite_id"));
  const supabase = await createClient();
  const { error } = await supabase.from("invite_codes").update({ revoked_at: new Date().toISOString() }).eq("id", id);
  if (!error) await audit(staff.id, "invite.revoke", "invite_code", id);
  revalidatePath("/admin/convites");
}

// ---------- Ações chamadas direto do cliente (UI otimista + "Desfazer") ----------
// Recebem argumentos tipados em vez de FormData, mas continuam sendo endpoints
// públicos: validam tudo com zod e conferem o papel de novo.

const studentStatusSchema = z.enum(["approved", "rejected", "blocked", "pending"]);
type StudentStatus = z.infer<typeof studentStatusSchema>;

export type StudentStatusResult = { ok: boolean; previous?: StudentStatus; message?: string };

/**
 * Muda o status do aluno e devolve o status anterior (para o "Desfazer").
 * `undo` só marca o registro de auditoria.
 */
export async function updateStudentStatus(
  studentId: string,
  status: StudentStatus,
  opts: { undo?: boolean } = {},
): Promise<StudentStatusResult> {
  const staff = await requireStaff();
  const id = idSchema.parse(studentId);
  const next = studentStatusSchema.parse(status);
  if (id === staff.id) return { ok: false, message: "Você não pode mudar o próprio status." };

  const supabase = await createClient();
  const { data: current } = await supabase.from("profiles").select("status").eq("id", id).maybeSingle();
  if (!current) return { ok: false, message: "Aluno não encontrado." };

  const { error } = await supabase
    .from("profiles")
    .update({
      status: next,
      approved_at: next === "approved" ? new Date().toISOString() : null,
      approved_by: next === "approved" ? staff.id : null,
    })
    .eq("id", id);
  if (error) return { ok: false, message: "Não foi possível salvar. Tente de novo." };

  await audit(staff.id, `student.${next}`, "profile", id, { from: current.status, undo: !!opts.undo });
  revalidatePath("/admin", "layout");
  return { ok: true, previous: current.status };
}

export type StudentGroupResult = { ok: boolean; previous?: string | null; message?: string };

/** Define o grupo prático do aluno no semestre e devolve o grupo anterior. */
export async function assignStudentGroup(
  studentId: string,
  semesterId: string,
  groupId: string | null,
  opts: { undo?: boolean } = {},
): Promise<StudentGroupResult> {
  const staff = await requireStaff();
  const sid = idSchema.parse(studentId);
  const sem = idSchema.parse(semesterId);
  const gid = groupId ? idSchema.parse(groupId) : null;

  const supabase = await createClient();
  const { data: current } = await supabase
    .from("semester_members")
    .select("practical_group_id")
    .eq("semester_id", sem)
    .eq("student_id", sid)
    .maybeSingle();

  const { error } = await supabase
    .from("semester_members")
    .upsert({ semester_id: sem, student_id: sid, practical_group_id: gid });
  if (error) return { ok: false, message: "Não foi possível trocar o grupo." };

  await audit(staff.id, "student.group", "profile", sid, { groupId: gid, undo: !!opts.undo });
  revalidatePath("/admin", "layout");
  return { ok: true, previous: current?.practical_group_id ?? null };
}

/** Nomes dos alunos para o menu de comandos (Ctrl/Cmd+K). Sem contato nenhum. */
export async function listStudentsForCommandMenu(): Promise<
  { id: string; name: string; status: StudentStatus }[]
> {
  await requireStaff();
  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("id, full_name, display_name, status")
    .not("consent_at", "is", null)
    .order("full_name");
  return (data ?? []).map((p) => ({
    id: p.id,
    name: p.display_name && p.display_name !== p.full_name ? `${p.full_name} (${p.display_name})` : p.full_name,
    status: p.status,
  }));
}

// ---------- Grupos práticos: renomear, remover com "Desfazer", criar padrão ----------

const groupNameSchema = z.string().trim().min(1, "Dê um nome ao grupo.").max(40, "Nome muito longo.");

export async function renameGroup(groupId: string, name: string): Promise<ActionState> {
  const staff = await requireAdmin();
  const id = idSchema.parse(groupId);
  const parsed = groupNameSchema.safeParse(name);
  if (!parsed.success) return { message: parsed.error.issues[0]?.message ?? "Nome inválido." };

  const supabase = await createClient();
  const { error } = await supabase.from("practical_groups").update({ name: parsed.data }).eq("id", id);
  if (error) {
    return { message: error.code === "23505" ? "Já existe um grupo com esse nome." : "Não foi possível renomear." };
  }
  await audit(staff.id, "group.rename", "practical_group", id, { name: parsed.data });
  revalidatePath("/admin", "layout");
  return { ok: true };
}

const groupSnapshotSchema = z.object({
  id: z.uuid(),
  semester_id: z.uuid(),
  name: groupNameSchema,
  sort_order: z.number().int().min(0).max(1000),
  memberIds: z.array(z.uuid()).max(1000),
  inviteIds: z.array(z.uuid()).max(1000),
});
export type GroupSnapshot = z.infer<typeof groupSnapshotSchema>;

export type DeleteGroupResult =
  | { ok: true; snapshot?: GroupSnapshot; members: number }
  | {
      ok: false;
      message?: string;
      /** O grupo tem horários/eventos/avisos ligados, que seriam apagados junto. */
      needsConfirm?: { schedule: number; events: number; announcements: number };
    };

/**
 * Remove um grupo prático. Alunos do grupo ficam sem grupo (não são apagados).
 * Se houver horários, eventos ou avisos só daquele grupo, eles somem junto
 * (on delete cascade): nesse caso pede confirmação (`force`) e não dá para desfazer.
 * Sem esses vínculos, devolve um retrato para `restoreGroup` desfazer.
 */
export async function deleteGroup(groupId: string, force = false): Promise<DeleteGroupResult> {
  const staff = await requireAdmin();
  const id = idSchema.parse(groupId);
  const supabase = await createClient();

  const count = (table: "class_schedule" | "calendar_events" | "announcement_groups" | "whatsapp_groups") =>
    supabase.from(table).select("practical_group_id", { count: "exact", head: true }).eq("practical_group_id", id);

  const [{ data: group }, { data: members }, { data: invites }, schedule, events, announcements, waGroups] =
    await Promise.all([
      supabase.from("practical_groups").select("id, semester_id, name, sort_order").eq("id", id).maybeSingle(),
      supabase.from("semester_members").select("student_id").eq("practical_group_id", id),
      supabase.from("invite_codes").select("id").eq("practical_group_id", id),
      count("class_schedule"),
      count("calendar_events"),
      count("announcement_groups"),
      count("whatsapp_groups"),
    ]);
  if (!group) return { ok: false, message: "Esse grupo já foi removido." };
  if ((waGroups.count ?? 0) > 0) {
    return { ok: false, message: "Esse grupo está ligado a um grupo de WhatsApp. Desvincule antes de remover." };
  }

  const linked = {
    schedule: schedule.count ?? 0,
    events: events.count ?? 0,
    announcements: announcements.count ?? 0,
  };
  const hasLinked = linked.schedule + linked.events + linked.announcements > 0;
  if (hasLinked && !force) return { ok: false, needsConfirm: linked };

  const { error } = await supabase.from("practical_groups").delete().eq("id", id);
  if (error) return { ok: false, message: "Não foi possível remover o grupo." };

  const memberIds = (members ?? []).map((m) => m.student_id);
  await audit(staff.id, "group.delete", "practical_group", id, { name: group.name, members: memberIds.length, ...linked });
  revalidatePath("/admin", "layout");
  return {
    ok: true,
    members: memberIds.length,
    snapshot: hasLinked ? undefined : { ...group, memberIds, inviteIds: (invites ?? []).map((i) => i.id) },
  };
}

/** Desfaz `deleteGroup`: recria o grupo com o mesmo id e devolve os alunos/convites a ele. */
export async function restoreGroup(input: GroupSnapshot): Promise<ActionState> {
  const staff = await requireAdmin();
  const snap = groupSnapshotSchema.parse(input);
  const supabase = await createClient();

  const { error } = await supabase
    .from("practical_groups")
    .insert({ id: snap.id, semester_id: snap.semester_id, name: snap.name, sort_order: snap.sort_order });
  if (error) {
    return {
      message: error.code === "23505" ? "Já existe outro grupo com esse nome." : "Não foi possível restaurar o grupo.",
    };
  }
  // Só devolve quem continua sem grupo (não desfaz trocas feitas nesse meio-tempo).
  if (snap.memberIds.length > 0) {
    await supabase
      .from("semester_members")
      .update({ practical_group_id: snap.id })
      .eq("semester_id", snap.semester_id)
      .in("student_id", snap.memberIds)
      .is("practical_group_id", null);
  }
  if (snap.inviteIds.length > 0) {
    await supabase
      .from("invite_codes")
      .update({ practical_group_id: snap.id })
      .in("id", snap.inviteIds)
      .is("practical_group_id", null);
  }
  await audit(staff.id, "group.restore", "practical_group", snap.id, { name: snap.name });
  revalidatePath("/admin", "layout");
  return { ok: true };
}

/** Cria "Grupo 1", "Grupo 2" e "Grupo 3" no semestre (pula os que já existem). */
export async function createDefaultGroups(semesterId: string, total = 3): Promise<ActionState> {
  const staff = await requireAdmin();
  const sem = idSchema.parse(semesterId);
  const n = z.number().int().min(1).max(10).parse(total);
  const supabase = await createClient();

  const { data: existing } = await supabase
    .from("practical_groups")
    .select("name, sort_order")
    .eq("semester_id", sem);
  const names = new Set((existing ?? []).map((g) => g.name.toLowerCase()));
  let order = Math.max(0, ...(existing ?? []).map((g) => g.sort_order));
  const rows = Array.from({ length: n }, (_, i) => `Grupo ${i + 1}`)
    .filter((name) => !names.has(name.toLowerCase()))
    .map((name) => ({ semester_id: sem, name, sort_order: ++order }));
  if (rows.length === 0) return { ok: true, message: "Os grupos já existem." };

  const { error } = await supabase.from("practical_groups").insert(rows);
  if (error) return { message: "Não foi possível criar os grupos." };
  await audit(staff.id, "group.create_defaults", "semester", sem, { names: rows.map((r) => r.name) });
  revalidatePath("/admin", "layout");
  return { ok: true, message: `${rows.length === 1 ? "Grupo criado" : `${rows.length} grupos criados`}.` };
}
