"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { audit } from "@/lib/audit";
import { requireStaff } from "@/lib/auth/guards";
import { fieldErrorsFrom, type ActionState } from "@/lib/forms";
import { runOnce } from "@/lib/idempotency";
import { createClient } from "@/lib/supabase/server";
import { syncAnnouncementDelivery } from "@/lib/whatsapp/sender";
import { getZapiStatus, listZapiGroups, zapiConfig, type ZapiGroup } from "@/lib/whatsapp/zapi";

// Toda action confere o papel de novo: Server Actions são endpoints públicos.

const PATH = "/admin/whatsapp";

const groupSchema = z
  .object({
    id: z
      .string()
      .transform((v) => (v === "" ? null : v))
      .pipe(z.uuid().nullable()),
    name: z.string().trim().min(2, "Dê um nome ao grupo.").max(80, "Máximo de 80 caracteres."),
    zapi_group_id: z
      .string()
      .trim()
      .regex(/^\d[\d-]{8,60}-group$/, "Use o id da Z-API, terminado em -group (ex.: 120363019502650977-group)."),
    semester_id: z.uuid("Escolha o semestre."),
    kind: z.enum(["general", "practical"], "Escolha o tipo."),
    practical_group_id: z
      .string()
      .transform((v) => (v === "" ? null : v))
      .pipe(z.uuid().nullable()),
    is_active: z.boolean(),
  })
  .refine((v) => v.kind === "general" || v.practical_group_id, {
    path: ["practical_group_id"],
    message: "Escolha o grupo prático deste subgrupo.",
  });

export async function saveWhatsAppGroup(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const staff = await requireStaff();
  return runOnce(`wa-group:${staff.id}`, formData, () => persistGroup(staff.id, formData));
}

async function persistGroup(staffId: string, formData: FormData): Promise<ActionState> {
  const str = (k: string) => {
    const v = formData.get(k);
    return typeof v === "string" ? v : "";
  };
  const parsed = groupSchema.safeParse({
    id: str("id"),
    name: str("name"),
    zapi_group_id: str("zapi_group_id"),
    semester_id: str("semester_id"),
    kind: str("kind"),
    practical_group_id: str("practical_group_id"),
    is_active: formData.get("is_active") === "on",
  });
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), message: "Revise os campos marcados." };
  const { id, ...values } = parsed.data;
  if (values.kind === "general") values.practical_group_id = null;

  const supabase = await createClient();
  if (values.practical_group_id) {
    const { data: pg } = await supabase
      .from("practical_groups")
      .select("semester_id")
      .eq("id", values.practical_group_id)
      .maybeSingle();
    if (!pg || pg.semester_id !== values.semester_id) {
      return { fieldErrors: { practical_group_id: "Esse grupo prático é de outro semestre." }, message: "Revise os campos marcados." };
    }
  }

  const { data, error } = id
    ? await supabase.from("whatsapp_groups").update(values).eq("id", id).select("id").maybeSingle()
    : await supabase.from("whatsapp_groups").insert(values).select("id").single();
  if (error?.code === "23505") {
    return { fieldErrors: { zapi_group_id: "Esse grupo já está cadastrado." }, message: "Revise os campos marcados." };
  }
  if (error || !data) return { message: "Não foi possível salvar o grupo." };

  await audit(staffId, id ? "whatsapp_group.update" : "whatsapp_group.create", "whatsapp_group", data.id, {
    name: values.name,
    kind: values.kind,
  });
  revalidatePath(PATH);
  return { ok: true, message: id ? "Grupo atualizado." : "Grupo cadastrado." };
}

export async function deleteWhatsAppGroup(groupId: string): Promise<ActionState> {
  const staff = await requireStaff();
  const id = z.uuid().safeParse(groupId);
  if (!id.success) return { message: "Grupo inválido." };
  const supabase = await createClient();
  const { data, error } = await supabase.from("whatsapp_groups").delete().eq("id", id.data).select("name");
  if (error || !data?.length) return { message: "Não foi possível remover o grupo." };
  await audit(staff.id, "whatsapp_group.delete", "whatsapp_group", id.data, { name: data[0].name });
  revalidatePath(PATH);
  return { ok: true, message: `“${data[0].name}” removido. O bot deixa de responder e de mandar avisos nele.` };
}

/** Kill switch: app_settings.bot_enabled. Desligado, nada sai da fila (nem respostas). */
export async function setBotEnabled(enabled: boolean): Promise<ActionState> {
  const staff = await requireStaff();
  if (typeof enabled !== "boolean") return { message: "Pedido inválido." };
  const supabase = await createClient();
  const { error } = await supabase
    .from("app_settings")
    .upsert({ key: "bot_enabled", value: enabled, updated_at: new Date().toISOString() });
  if (error) return { message: "Não foi possível mudar o estado do bot." };
  await audit(staff.id, enabled ? "bot.enable" : "bot.disable", "app_settings", "bot_enabled");
  revalidatePath(PATH);
  return { ok: true, message: enabled ? "Bot ligado. A fila volta a andar." : "Bot pausado. Nada sai até você ligar de novo." };
}

/** Falhou → volta para a fila do zero (tentativas zeradas). */
export async function retryOutboxMessage(messageId: string): Promise<ActionState> {
  const staff = await requireStaff();
  const id = z.uuid().safeParse(messageId);
  if (!id.success) return { message: "Mensagem inválida." };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("whatsapp_outbox")
    .update({ status: "pending", attempts: 0, last_error: null, not_before: new Date().toISOString() })
    .eq("id", id.data)
    .in("status", ["failed", "skipped"])
    // Resposta antiga não volta: chegaria fora de contexto.
    .eq("is_reply", false)
    .select("source, to_id, attempts");
  if (error || !data?.length) {
    return { message: "Só dá para reenfileirar avisos que falharam ou foram cancelados (respostas antigas não voltam)." };
  }
  await syncAnnouncementDelivery(supabase, data[0], { status: "pending", last_error: null });
  await audit(staff.id, "outbox.retry", "whatsapp_outbox", id.data);
  revalidatePath(PATH);
  return { ok: true, message: "De volta à fila. Sai no próximo ciclo, respeitando os limites." };
}

/** Pendente → cancelada (status skipped). */
export async function cancelOutboxMessage(messageId: string): Promise<ActionState> {
  const staff = await requireStaff();
  const id = z.uuid().safeParse(messageId);
  if (!id.success) return { message: "Mensagem inválida." };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("whatsapp_outbox")
    .update({ status: "skipped", last_error: "Cancelada no painel." })
    .eq("id", id.data)
    .eq("status", "pending")
    .select("source, to_id, attempts");
  if (error || !data?.length) return { message: "Essa mensagem já saiu da fila." };
  await syncAnnouncementDelivery(supabase, data[0], { status: "skipped", last_error: "Cancelada no painel." });
  await audit(staff.id, "outbox.cancel", "whatsapp_outbox", id.data);
  revalidatePath(PATH);
  return { ok: true, message: "Mensagem cancelada." };
}

export type ZapiGroupsResult = { ok: boolean; message?: string; groups?: ZapiGroup[] };

/** "Buscar meus grupos": lista os grupos do número do bot (só com a instância conectada). */
export async function fetchZapiGroups(): Promise<ZapiGroupsResult> {
  await requireStaff();
  const cfg = zapiConfig();
  if (!cfg) return { ok: false, message: "A Z-API ainda não está configurada (faltam as variáveis de ambiente)." };
  try {
    const status = await getZapiStatus(cfg);
    if (!status.connected) return { ok: false, message: "O número do bot não está conectado. Leia o QR code no painel da Z-API." };
    const groups = await listZapiGroups(cfg);
    return {
      ok: true,
      groups,
      message: groups.length ? undefined : "O número do bot ainda não está em nenhum grupo.",
    };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : "Não foi possível falar com a Z-API." };
  }
}
