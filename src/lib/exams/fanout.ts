import "server-only";

import { createHash } from "node:crypto";

import { resolveWhatsAppTargets, type FanoutResult } from "@/lib/announcements/fanout";
import { APP_TIMEZONE, publicEnv } from "@/lib/env";
import { examName, examWhen } from "@/lib/exams";
import type { Database, TablesInsert } from "@/types/database";
import type { SupabaseClient } from "@supabase/supabase-js";

type Client = SupabaseClient<Database>;

export type FanoutExam = {
  id: string;
  semester_id: string;
  kind: string;
  label: string | null;
  practical_group_id: string | null;
  starts_at: string | null;
  ends_at: string | null;
  all_day: boolean;
  location: string | null;
  content_md: string | null;
  subject_name: string;
  /** Quantos anexos a prova tem (a mensagem só avisa que existem; o arquivo fica no portal). */
  files_count?: number;
};

/** Passou disso, a mensagem leva um trecho e o link para ler o resto no portal. */
const MAX_BODY_CHARS = 1200;

/** `**negrito**` (portal) → `*negrito*` (WhatsApp). */
const toWhatsApp = (md: string) => md.replace(/\*\*([^*]+)\*\*/g, "*$1*");

/**
 * Texto da prova para o grupo. O cabeçalho muda por destino (turma / grupo prático),
 * para não sair a mesma mensagem idêntica em vários grupos (anti-banimento).
 */
export function examWhatsAppText(
  e: FanoutExam,
  target: { practicalGroup: string | null },
  url: string,
  isUpdate: boolean,
): string {
  const when = examWhen(e, APP_TIMEZONE);
  const forWhom = target.practicalGroup ? ` para o ${target.practicalGroup}` : " para a turma";
  const header = `_${isUpdate ? "Prova atualizada" : "Matéria da prova"}${forWhom}_`;
  const title = `*${examName(e.kind, e.label)} · ${e.subject_name}*`;
  const date = when.dateLabel ? `Data: ${when.dateLabel}${when.timeLabel ? `, ${when.timeLabel}` : ""}` : "Data: ainda não divulgada";
  const place = e.location ? `Local: ${e.location}` : null;
  const body = toWhatsApp((e.content_md ?? "").trim());
  const excerpt = body.length > MAX_BODY_CHARS ? `${body.slice(0, MAX_BODY_CHARS).replace(/\s+\S*$/, "")}…` : body;
  const files = e.files_count ? `${e.files_count === 1 ? "1 anexo" : `${e.files_count} anexos`} no portal.` : null;
  return [header, title, date, place, excerpt ? `\n*O que cai:*\n${excerpt}` : null, files, "", `Ver no portal: ${url}`]
    .filter((l) => l !== null)
    .join("\n");
}

/** Muda quando muda o que a turma precisa saber (data, local, matéria): só então reenvia. */
function versionKey(e: FanoutExam): string {
  return createHash("sha256")
    .update(JSON.stringify([e.kind, e.label, e.practical_group_id, e.starts_at, e.ends_at, e.all_day, e.location, e.content_md]))
    .digest("hex")
    .slice(0, 16);
}

/**
 * Enfileira a prova na whatsapp_outbox (NÃO envia: quem drena a fila é o robô, com os
 * limites anti-banimento). Turma toda → grupo(s) geral(is); prova de grupo prático → subgrupo.
 *
 * Idempotência: `source` = exam:<id>:<versão>. Salvar de novo sem mudar data, local ou
 * matéria não manda nada; mudar algum deles manda "Prova atualizada".
 * Serve para o site (sessão da representação) e para o bot (cliente de serviço).
 */
export async function queueExamWhatsApp(supabase: Client, e: FanoutExam, semesterCode: string): Promise<FanoutResult> {
  const groupIds = e.practical_group_id ? [e.practical_group_id] : [];
  const { targets, missingGroups } = await resolveWhatsAppTargets(supabase, e.semester_id, groupIds.length ? "groups" : "all", groupIds);
  if (targets.length === 0) return { queued: 0, alreadyQueued: 0, missingGroups, noTargets: true };

  const prefix = `exam:${e.id}:`;
  const source = `${prefix}${versionKey(e)}`;
  const { data: previous, error: readError } = await supabase
    .from("whatsapp_outbox")
    .select("source, to_id")
    .like("source", `${prefix}%`)
    .neq("status", "failed");
  if (readError) throw new Error(`Falha ao ler a fila: ${readError.message}`);

  const sameVersion = new Set((previous ?? []).filter((p) => p.source === source).map((p) => p.to_id));
  const isUpdate = (previous ?? []).some((p) => p.source !== source);
  const url = `${publicEnv.NEXT_PUBLIC_APP_URL.replace(/\/$/, "")}/${semesterCode}/provas#prova-${e.id}`;

  const outbox: TablesInsert<"whatsapp_outbox">[] = targets
    .filter((t) => !sameVersion.has(t.zapiGroupId))
    .map((t) => ({
      to_id: t.zapiGroupId,
      kind: "text",
      payload: { phone: t.zapiGroupId, message: examWhatsAppText(e, t, url, isUpdate) },
      priority: 5,
      is_reply: false,
      source,
      status: "pending",
    }));
  if (outbox.length) {
    const { error } = await supabase.from("whatsapp_outbox").insert(outbox);
    if (error) throw new Error(`Falha ao enfileirar no WhatsApp: ${error.message}`);
  }
  return { queued: outbox.length, alreadyQueued: targets.length - outbox.length, missingGroups, noTargets: false };
}
