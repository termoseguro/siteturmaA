"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { CITIES } from "@/lib/cities";
import { fieldErrorsFrom, type ActionState } from "@/lib/forms";
import { isPhoneCountry, toE164, type PhoneCountry } from "@/lib/phone";
import { createClient } from "@/lib/supabase/server";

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
});

/**
 * O aluno edita o próprio perfil: foto, nome, apelido, WhatsApp, cidade/carona,
 * monitor(a) e esconder contato. Usa o client do usuário (RLS "self" em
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
  });
  if (!parsed.success) {
    return { message: "Confira os campos destacados.", fieldErrors: fieldErrorsFrom(parsed.error) };
  }
  const input = parsed.data;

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

  // Nome, foto e contato aparecem no portal inteiro (header, carômetro, aniversários).
  revalidatePath("/", "layout");
  redirect("/perfil?salvo=1");
}
