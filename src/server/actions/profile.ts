"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { CITIES } from "@/lib/cities";
import { fieldErrorsFrom, type ActionState } from "@/lib/forms";
import { isPhoneCountry, toE164, type PhoneCountry } from "@/lib/phone";
import { LANGUAGES, TAG_LIMITS, cleanInstagram, cleanTags } from "@/lib/social";
import { getActiveSemester } from "@/lib/semesters";
import { saveRelationship } from "@/server/actions/relationship";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";

const optionalText = (max: number, message?: string) =>
  z
    .string()
    .trim()
    .max(max, message)
    .transform((v) => (v === "" ? null : v));

const schema = z.object({
  full_name: z.string().trim().min(3, "Digite seu nome completo.").max(120, "Nome muito longo."),
  display_name: optionalText(40, "Apelido muito longo (até 40 letras)."),
  phone_country: z.string().refine(isPhoneCountry, "Escolha o país do número."),
  phone: z.string().trim().min(1, "Digite seu WhatsApp."),
  city: z.enum(CITIES.map((c) => c.value) as [string, ...string[]], "Escolha a cidade onde mora."),
  carpool: z.boolean(),
  is_tutor: z.boolean(),
  hide_contact: z.boolean(),
  avatar_path: optionalText(200),
  bio: optionalText(280, "Até 280 caracteres."),
  instagram: z
    .string()
    .transform(cleanInstagram)
    .refine((v) => v === "" || /^[A-Za-z0-9._]{1,30}$/.test(v), "Use só o @ do Instagram (letras, números, ponto e _).")
    .transform((v) => (v === "" ? null : v)),
  hometown: optionalText(60, "Até 60 caracteres."),
  languages: z.array(z.enum(LANGUAGES)),
  can_help: z.array(z.string()).transform((v) => cleanTags(v, TAG_LIMITS.can_help)),
  needs_help: z.array(z.string()).transform((v) => cleanTags(v, TAG_LIMITS.needs_help)),
  interests: z.array(z.string()).transform((v) => cleanTags(v, TAG_LIMITS.interests)),
});

const strings = (formData: FormData, key: string) =>
  formData.getAll(key).filter((v): v is string => typeof v === "string");

/**
 * O aluno edita o próprio perfil: foto, nome, apelido, WhatsApp, cidade/carona,
 * monitor(a), esconder contato, grupo prático (uma vez) e o perfil social (bio, Instagram, idiomas, ajuda, hobbies). Usa o client do usuário (RLS "self" em
 * `profiles` e `student_private`); papel e status continuam protegidos pelo trigger.
 */
export async function updateMyProfile(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  const user = auth.user;
  if (!user) redirect("/login");

  const parsed = schema.safeParse({
    full_name: formData.get("full_name") ?? "",
    display_name: formData.get("display_name") ?? "",
    phone_country: formData.get("phone_country") ?? "BR",
    phone: formData.get("phone") ?? "",
    city: formData.get("city") ?? "",
    carpool: formData.get("carpool") === "on",
    is_tutor: formData.get("is_tutor") === "on",
    hide_contact: formData.get("hide_contact") === "on",
    avatar_path: formData.get("avatar_path") ?? "",
    bio: formData.get("bio") ?? "",
    instagram: formData.get("instagram") ?? "",
    hometown: formData.get("hometown") ?? "",
    languages: strings(formData, "languages"),
    can_help: strings(formData, "can_help"),
    needs_help: strings(formData, "needs_help"),
    interests: strings(formData, "interests"),
  });
  if (!parsed.success) {
    return { message: "Confira os campos destacados.", fieldErrors: fieldErrorsFrom(parsed.error) };
  }
  const input = parsed.data;

  // Grupo prático (opcional): precisa ser um grupo do semestre ativo.
  const groupRaw = String(formData.get("practical_group_id") ?? "");
  let groupId: string | null = null;
  let semesterId: string | null = null;
  if (groupRaw) {
    const semester = z.uuid().safeParse(groupRaw).success ? await getActiveSemester() : null;
    const { data: group } = semester
      ? await createServiceClient()
          .from("practical_groups")
          .select("id")
          .eq("id", groupRaw)
          .eq("semester_id", semester.id)
          .maybeSingle()
      : { data: null };
    if (!group || !semester) {
      return { message: "Confira os campos destacados.", fieldErrors: { practical_group_id: "Escolha um grupo da lista." } };
    }
    groupId = group.id;
    semesterId = semester.id;
  }

  // Mesma regra do cadastro: celular válido, no formato que o bot do WhatsApp usa.
  const phoneE164 = toE164(input.phone, input.phone_country as PhoneCountry);
  if (!phoneE164) {
    return {
      message: "Confira os campos destacados.",
      fieldErrors: { phone: "Número inválido. Confira o país e o celular com DDD." },
    };
  }

  // A foto nova precisa estar na pasta do próprio aluno.
  if (input.avatar_path && !input.avatar_path.startsWith(`${user.id}/`)) {
    return { message: "Foto inválida. Envie de novo." };
  }

  const { error: profileError } = await supabase
    .from("profiles")
    .update({
      full_name: input.full_name,
      display_name: input.display_name,
      city: input.city,
      carpool: input.city === "foz_do_iguacu" && input.carpool,
      is_tutor: input.is_tutor,
      hide_contact: input.hide_contact,
      bio: input.bio,
      instagram: input.instagram,
      hometown: input.hometown,
      languages: input.languages,
      can_help: input.can_help,
      needs_help: input.needs_help,
      interests: input.interests,
      ...(input.avatar_path ? { avatar_path: input.avatar_path } : {}),
    })
    .eq("id", user.id);
  if (profileError) return { message: "Não foi possível salvar seu perfil. Tente de novo em instantes." };

  // Só o telefone muda aqui (data de nascimento e e-mail ficam como estão).
  const { data: updated, error: privateError } = await supabase
    .from("student_private")
    .update({ phone_e164: phoneE164 })
    .eq("student_id", user.id)
    .select("student_id");
  if (privateError) {
    if (privateError.code === "23505") {
      return { message: "Confira os campos destacados.", fieldErrors: { phone: "Este número já está no cadastro de outra pessoa." } };
    }
    return { message: "Seu perfil foi salvo, mas o WhatsApp não. Tente de novo." };
  }
  if (!updated?.length) {
    // Sem linha privada (cadastro antigo): cria só com o telefone e o e-mail da conta.
    const { error } = await supabase
      .from("student_private")
      .insert({ student_id: user.id, phone_e164: phoneE164, email: user.email ?? null });
    if (error) {
      if (error.code === "23505") {
        return { message: "Confira os campos destacados.", fieldErrors: { phone: "Este número já está no cadastro de outra pessoa." } };
      }
      return { message: "Seu perfil foi salvo, mas o WhatsApp não. Tente de novo." };
    }
  }

  // Matrícula é da equipe (RLS), então o grupo é gravado pelo servidor, e só se o aluno
  // ainda não tiver um: trocar de grupo depois é com a representação (subgrupos do WhatsApp).
  if (groupId && semesterId) {
    const { error } = await createServiceClient()
      .from("semester_members")
      .update({ practical_group_id: groupId })
      .eq("semester_id", semesterId)
      .eq("student_id", user.id)
      .is("practical_group_id", null);
    if (error) return { message: "Seu perfil foi salvo, mas o grupo prático não. Tente de novo." };
  }

  // Estado civil (opcional): vazio apaga. Fica numa tabela à parte, com quem vê escolhido pela pessoa.
  const rel = await saveRelationship(
    String(formData.get("relationship_status") ?? ""),
    String(formData.get("relationship_visibility") ?? "crush"),
  );
  if (!rel.ok) return { message: "Seu perfil foi salvo, mas o estado civil não. Tente de novo." };

  // Nome, foto e contato aparecem no portal inteiro (header, carômetro, aniversários).
  revalidatePath("/", "layout");
  redirect("/perfil?salvo=1");
}
