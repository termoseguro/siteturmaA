"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { queueAnnouncementWhatsApp, type FanoutResult } from "@/lib/announcements/fanout";
import { audit } from "@/lib/audit";
import { requireStaff } from "@/lib/auth/guards";
import { fieldErrorsFrom, type ActionState } from "@/lib/forms";
import { listSemesters } from "@/lib/semesters";
import { createClient } from "@/lib/supabase/server";

// Server Actions são endpoints públicos: toda action confere o papel de novo.

export type AnnouncementActionState = ActionState & { id?: string; status?: "draft" | "published" | "archived" };

const idSchema = z.uuid();

const announcementSchema = z
  .object({
    id: z.uuid(),
    semester_id: z.uuid(),
    title: z.string().trim().min(3, "Dê um título com pelo menos 3 letras.").max(140, "Título muito longo (máx. 140)."),
    body: z
      .string()
      .transform((v) => v.replace(/\r\n/g, "\n").trim())
      .pipe(z.string().min(1, "Escreva o aviso.").max(6000, "Aviso muito longo (máx. 6.000 caracteres).")),
    audience: z.enum(["all", "groups"]),
    group_ids: z.array(z.uuid()),
    is_urgent: z.boolean(),
    is_official: z.boolean(),
    pinned: z.boolean(),
    send_whatsapp: z.boolean(),
    intent: z.enum(["draft", "publish", "save"]),
  })
  .refine((a) => a.audience === "all" || a.group_ids.length > 0, {
    path: ["group_ids"],
    message: "Escolha pelo menos um grupo prático.",
  });

function checked(formData: FormData, name: string) {
  return formData.get(name) === "on";
}

function revalidateAnnouncements(id?: string) {
  revalidatePath("/admin/avisos");
  if (id) revalidatePath(`/admin/avisos/${id}`);
  // Home e lista/detalhe de avisos de todos os semestres.
  revalidatePath("/[semestre]", "layout");
}

function fanoutMessage(r: FanoutResult): string {
  if (r.noTargets) {
    return r.missingGroups.length
      ? `Não foi para o WhatsApp: ${r.missingGroups.join(", ")} ainda não tem grupo de WhatsApp cadastrado.`
      : "Não foi para o WhatsApp: nenhum grupo de WhatsApp cadastrado para este público.";
  }
  const parts: string[] = [];
  if (r.queued) parts.push(`${r.queued} ${r.queued === 1 ? "mensagem entrou" : "mensagens entraram"} na fila do WhatsApp.`);
  if (r.alreadyQueued) parts.push("Os grupos que já tinham recebido não recebem de novo.");
  if (r.missingGroups.length) parts.push(`Sem grupo de WhatsApp: ${r.missingGroups.join(", ")}.`);
  return parts.join(" ");
}

/**
 * Cria ou atualiza um aviso. O id vem da página (gerado no servidor), então um
 * clique duplo vira a mesma linha em vez de dois avisos.
 * intent: "draft" (salva como rascunho), "publish" (publica) ou "save" (mantém a situação).
 */
export async function saveAnnouncement(
  _prev: AnnouncementActionState,
  formData: FormData,
): Promise<AnnouncementActionState> {
  const staff = await requireStaff();
  const parsed = announcementSchema.safeParse({
    id: formData.get("id"),
    semester_id: formData.get("semester_id"),
    title: formData.get("title") ?? "",
    body: formData.get("body") ?? "",
    audience: formData.get("audience"),
    group_ids: formData.getAll("group_ids"),
    is_urgent: checked(formData, "is_urgent"),
    is_official: checked(formData, "is_official"),
    pinned: checked(formData, "pinned"),
    send_whatsapp: checked(formData, "send_whatsapp"),
    intent: formData.get("intent"),
  });
  if (!parsed.success) {
    return { fieldErrors: fieldErrorsFrom(parsed.error), message: "Confira os campos destacados." };
  }
  const input = parsed.data;
  const supabase = await createClient();

  const { data: existing } = await supabase
    .from("announcements")
    .select("id, semester_id, status, published_at")
    .eq("id", input.id)
    .maybeSingle();

  const semesterId = existing?.semester_id ?? input.semester_id;
  const semester = (await listSemesters()).find((s) => s.id === semesterId);
  if (!semester) return { message: "Semestre não encontrado." };

  // Grupos precisam ser do mesmo semestre do aviso.
  const groupIds = input.audience === "groups" ? [...new Set(input.group_ids)] : [];
  if (groupIds.length) {
    const { data: valid } = await supabase
      .from("practical_groups")
      .select("id")
      .eq("semester_id", semesterId)
      .in("id", groupIds);
    if ((valid ?? []).length !== groupIds.length) {
      return { fieldErrors: { group_ids: "Algum grupo escolhido não é deste semestre." } };
    }
  }

  const status =
    input.intent === "publish" ? "published" : input.intent === "draft" ? "draft" : (existing?.status ?? "draft");
  const publishedAt =
    status === "published" ? (existing?.published_at ?? new Date().toISOString()) : (existing?.published_at ?? null);
  const becamePublished = status === "published" && existing?.status !== "published";

  const { error } = await supabase.from("announcements").upsert({
    id: input.id,
    semester_id: semesterId,
    title: input.title,
    body_md: input.body,
    audience: input.audience,
    is_urgent: input.is_urgent,
    is_official: input.is_official,
    pinned: input.pinned,
    send_whatsapp: input.send_whatsapp,
    // Marcado para o futuro envio por e-mail (Resend) de avisos oficiais/urgentes.
    send_email: input.is_official || input.is_urgent,
    status,
    published_at: publishedAt,
    ...(existing ? {} : { created_by: staff.id }),
  });
  if (error) return { message: "Não foi possível salvar o aviso. Tente de novo." };

  // Público: troca a lista inteira de grupos (é pequena).
  const { error: delError } = await supabase.from("announcement_groups").delete().eq("announcement_id", input.id);
  if (!delError && groupIds.length) {
    await supabase
      .from("announcement_groups")
      .insert(groupIds.map((g) => ({ announcement_id: input.id, practical_group_id: g })));
  }

  const messages: string[] = [];
  let fanout: FanoutResult | null = null;
  if (status === "published") {
    messages.push(becamePublished ? "Aviso publicado no portal." : "Aviso atualizado.");
    if (input.send_whatsapp) {
      try {
        fanout = await queueAnnouncementWhatsApp(
          supabase,
          { ...input, id: input.id, semester_id: semesterId, body_md: input.body },
          groupIds,
          semester.code,
        );
        const text = fanoutMessage(fanout);
        if (text && (becamePublished || fanout.queued || fanout.noTargets)) messages.push(text);
      } catch (e) {
        console.error("[avisos] fila do WhatsApp", e);
        messages.push("Não deu para colocar na fila do WhatsApp agora. Salve de novo para tentar outra vez.");
      }
    }
    // TODO(módulo 4 / Resend): se oficial ou urgente, mandar e-mail aos aprovados e
    // registrar em announcement_deliveries (channel 'email'). Ainda não envia nada.
    // TODO(módulo 8): upsert em kb_documents (source_type 'announcement') para o chatbot.
  } else {
    messages.push(status === "draft" ? "Rascunho salvo. Só a equipe vê." : "Aviso salvo.");
  }

  await audit(
    staff.id,
    becamePublished ? "announcement.publish" : existing ? "announcement.update" : "announcement.create",
    "announcement",
    input.id,
    {
      status,
      audience: input.audience,
      groups: groupIds,
      urgent: input.is_urgent,
      official: input.is_official,
      whatsapp: fanout ? { queued: fanout.queued, missing: fanout.missingGroups } : null,
    },
  );
  revalidateAnnouncements(input.id);
  return { ok: true, id: input.id, status, message: messages.join(" ") };
}

/** Arquivar (some do portal), restaurar ou voltar para rascunho. Não reenvia WhatsApp. */
export async function setAnnouncementStatus(formData: FormData) {
  const staff = await requireStaff();
  const id = idSchema.parse(formData.get("id"));
  const action = z.enum(["archive", "restore", "unpublish"]).parse(formData.get("action"));

  const supabase = await createClient();
  const { data: current } = await supabase
    .from("announcements")
    .select("status, published_at")
    .eq("id", id)
    .maybeSingle();
  if (!current) return;

  const status =
    action === "archive" ? "archived" : action === "unpublish" ? "draft" : current.published_at ? "published" : "draft";
  const { error } = await supabase.from("announcements").update({ status }).eq("id", id);
  if (!error) await audit(staff.id, `announcement.${action}`, "announcement", id, { from: current.status, to: status });
  revalidateAnnouncements(id);
}

export async function toggleAnnouncementPin(formData: FormData) {
  const staff = await requireStaff();
  const id = idSchema.parse(formData.get("id"));
  const pinned = formData.get("pinned") === "true";

  const supabase = await createClient();
  const { error } = await supabase.from("announcements").update({ pinned }).eq("id", id);
  if (!error) await audit(staff.id, pinned ? "announcement.pin" : "announcement.unpin", "announcement", id);
  revalidateAnnouncements(id);
}

/** Só rascunhos podem ser apagados; o que já foi publicado é arquivado (fica o histórico). */
export async function deleteAnnouncement(formData: FormData) {
  const staff = await requireStaff();
  const id = idSchema.parse(formData.get("id"));

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("announcements")
    .delete()
    .eq("id", id)
    .eq("status", "draft")
    .is("published_at", null)
    .select("title");
  if (!error && data?.length) await audit(staff.id, "announcement.delete", "announcement", id, { title: data[0].title });
  revalidateAnnouncements();
  redirect("/admin/avisos?status=draft");
}
