"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { audit } from "@/lib/audit";
import { requireStaff } from "@/lib/auth/guards";
import { fieldErrorsFrom, type ActionState } from "@/lib/forms";
import { createClient } from "@/lib/supabase/server";

// Toda action do painel confere o papel de novo: Server Actions são endpoints públicos.

const idSchema = z.uuid();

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
  const staff = await requireStaff();
  const parsed = semesterSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error) };

  const supabase = await createClient();
  const { data, error } = await supabase.from("semesters").insert(parsed.data).select("id").single();
  if (error) {
    return error.code === "23505"
      ? { fieldErrors: { code: "Já existe um semestre com esse código." } }
      : { message: "Não foi possível criar o semestre." };
  }
  await audit(staff.id, "semester.create", "semester", data.id, parsed.data);
  revalidatePath("/admin/semestres");
  return { ok: true, message: "Semestre criado. Adicione os grupos práticos e ative quando começar." };
}

export async function activateSemester(formData: FormData) {
  const staff = await requireStaff();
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
  const staff = await requireStaff();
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
  await audit(staff.id, "group.create", "semester", parsed.data.semester_id, { name: parsed.data.name });
  revalidatePath("/admin/semestres");
  return { ok: true };
}

export async function removeGroup(formData: FormData) {
  const staff = await requireStaff();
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
    created_by: staff.id,
    expires_at: expires_days ? new Date(Date.now() + expires_days * 86400_000).toISOString() : null,
  });
  if (error) return { message: "Não foi possível criar o convite. Tente de novo." };
  await audit(staff.id, "invite.create", "invite_code", code);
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
