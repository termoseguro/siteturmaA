"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { fieldErrorsFrom, type ActionState } from "@/lib/forms";
import { CITIES } from "@/lib/cities";
import { isPhoneCountry, toE164 } from "@/lib/phone";
import { getActiveSemester } from "@/lib/semesters";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === "" ? null : v));

const schema = z.object({
  full_name: z.string().trim().min(3, "Digite seu nome completo.").max(120),
  display_name: optionalText(40),
  phone_country: z.string().refine(isPhoneCountry, "Escolha o país do número."),
  phone: z.string().trim().min(1, "Digite seu WhatsApp."),
  birth_date: z.iso.date("Informe sua data de nascimento.").refine((d) => {
    const age = (Date.now() - new Date(d).getTime()) / (365.25 * 24 * 3600 * 1000);
    return age >= 14 && age <= 90;
  }, "Confira a data de nascimento."),
  invite_code: optionalText(32),
  city: z.enum(CITIES.map((c) => c.value) as [string, ...string[]], "Escolha a cidade onde mora."),
  carpool: z.boolean(),
  is_tutor: z.boolean(),
  hide_contact: z.boolean(),
  consent: z.literal(true, "Para continuar, aceite o termo de uso dos dados."),
  avatar_path: optionalText(200),
});

/** Baixa a foto do Google (se houver) para o bucket do aluno. Falhar aqui não impede o cadastro. */
async function importGoogleAvatar(userId: string, url: unknown): Promise<string | null> {
  if (typeof url !== "string") return null;
  try {
    const parsed = new URL(url);
    if (!parsed.hostname.endsWith(".googleusercontent.com")) return null;
    const res = await fetch(parsed, { signal: AbortSignal.timeout(5000) });
    const type = res.headers.get("content-type") ?? "";
    if (!res.ok || !type.startsWith("image/")) return null;
    const bytes = await res.arrayBuffer();
    if (bytes.byteLength > 2 * 1024 * 1024) return null;
    const path = `${userId}/google.jpg`;
    const supabase = await createClient();
    const { error } = await supabase.storage.from("avatars").upload(path, bytes, { contentType: type, upsert: true });
    return error ? null : path;
  } catch {
    return null;
  }
}

export async function completeRegistration(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  const user = auth.user;
  if (!user) redirect("/login");

  const parsed = schema.safeParse({
    full_name: formData.get("full_name") ?? "",
    display_name: formData.get("display_name") ?? "",
    phone: formData.get("phone") ?? "",
    birth_date: formData.get("birth_date") ?? "",
    phone_country: formData.get("phone_country") ?? "BR",
    invite_code: formData.get("invite_code") ?? "",
    city: formData.get("city") ?? "",
    carpool: formData.get("carpool") === "on",
    is_tutor: formData.get("is_tutor") === "on",
    hide_contact: formData.get("hide_contact") === "on",
    consent: formData.get("consent") === "on",
    avatar_path: formData.get("avatar_path") ?? "",
  });
  if (!parsed.success) {
    return { message: "Confira os campos destacados.", fieldErrors: fieldErrorsFrom(parsed.error) };
  }
  const input = parsed.data;

  // Celular com código do país, no formato que o bot do WhatsApp usa (+55..., +595...).
  const phoneE164 = toE164(input.phone, input.phone_country as Parameters<typeof toE164>[1]);
  if (!phoneE164) {
    return { message: "Confira os campos destacados.", fieldErrors: { phone: "Número inválido. Confira o país e o celular com DDD." } };
  }

  // A foto enviada precisa estar na pasta do próprio aluno.
  if (input.avatar_path && !input.avatar_path.startsWith(`${user.id}/`)) {
    return { message: "Foto inválida. Envie de novo." };
  }

  const semester = await getActiveSemester();
  if (!semester) return { message: "O delegado ainda não abriu o semestre. Tente mais tarde." };

  const service = createServiceClient();

  // Código de convite (opcional, ou obrigatório se INVITE_CODE_REQUIRED=true).
  let invite: { id: string; auto_approve: boolean; practical_group_id: string | null; uses: number } | null = null;
  if (input.invite_code) {
    const { data } = await service
      .from("invite_codes")
      .select("id, auto_approve, practical_group_id, uses, max_uses, expires_at, revoked_at, semester_id")
      .eq("code", input.invite_code.toUpperCase())
      .maybeSingle();
    const valid =
      data &&
      !data.revoked_at &&
      data.semester_id === semester.id &&
      (!data.expires_at || new Date(data.expires_at) > new Date()) &&
      (data.max_uses == null || data.uses < data.max_uses);
    if (!valid) return { fieldErrors: { invite_code: "Código de convite inválido ou expirado." } };
    invite = data;
  } else if (process.env.INVITE_CODE_REQUIRED === "true") {
    return { fieldErrors: { invite_code: "Peça o código de convite ao delegado." } };
  }

  const avatarPath = input.avatar_path ?? (await importGoogleAvatar(user.id, user.user_metadata?.avatar_url));

  // Dados públicos do perfil (o trigger impede o aluno de mudar papel/status).
  const { error: profileError } = await supabase
    .from("profiles")
    .update({
      full_name: input.full_name,
      display_name: input.display_name,
      city: input.city,
      carpool: input.city === "foz_do_iguacu" && input.carpool,
      is_tutor: input.is_tutor,
      hide_contact: input.hide_contact,
      consent_at: new Date().toISOString(),
      ...(avatarPath ? { avatar_path: avatarPath } : {}),
    })
    .eq("id", user.id);
  if (profileError) return { message: "Não foi possível salvar seu perfil. Tente de novo." };

  // Dados sensíveis (só o aluno e o delegado veem).
  const { error: privateError } = await supabase
    .from("student_private")
    .upsert({ student_id: user.id, phone_e164: phoneE164, birth_date: input.birth_date, email: user.email ?? null });
  if (privateError) {
    if (privateError.code === "23505") return { fieldErrors: { phone: "Este telefone já está cadastrado." } };
    return { message: "Não foi possível salvar seus dados. Tente de novo." };
  }

  // Matrícula no semestre ativo (só a equipe insere pelo client; aqui usamos o servidor).
  const { error: memberError } = await service.from("semester_members").upsert({
    semester_id: semester.id,
    student_id: user.id,
    // Grupo prático é escolhido depois ("Complete seu cadastro"), a não ser que o convite já defina.
    practical_group_id: invite?.practical_group_id ?? null,
  });
  if (memberError) return { message: "Não foi possível concluir a matrícula. Tente de novo." };

  if (invite) {
    await service.from("invite_codes").update({ uses: invite.uses + 1 }).eq("id", invite.id);
    if (invite.auto_approve) {
      await service
        .from("profiles")
        .update({ status: "approved", approved_at: new Date().toISOString() })
        .eq("id", user.id)
        .eq("status", "pending");
      redirect("/");
    }
  }

  redirect("/aguardando");
}

/** "Complete seu cadastro": o aluno escolhe o grupo prático quando o delegado já criou os grupos. */
export async function choosePracticalGroup(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/login");

  const groupId = z.uuid().safeParse(formData.get("practical_group_id"));
  if (!groupId.success) return { fieldErrors: { practical_group_id: "Escolha seu grupo." } };

  const semester = await getActiveSemester();
  if (!semester) return { message: "Nenhum semestre ativo." };

  const service = createServiceClient();
  const { data: group } = await service
    .from("practical_groups")
    .select("id")
    .eq("id", groupId.data)
    .eq("semester_id", semester.id)
    .maybeSingle();
  if (!group) return { fieldErrors: { practical_group_id: "Escolha um grupo da lista." } };

  // Só define se ainda não tiver grupo (trocar de grupo depois é com o delegado).
  const { data: updated, error } = await service
    .from("semester_members")
    .update({ practical_group_id: group.id })
    .eq("semester_id", semester.id)
    .eq("student_id", auth.user.id)
    .is("practical_group_id", null)
    .select("student_id");
  if (error || !updated?.length) return { message: "Não foi possível salvar. Fale com o delegado." };

  revalidatePath("/", "layout");
  return { ok: true, message: "Grupo salvo!" };
}
