import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database, Json } from "@/types/database";
import { answerQuestion, type Answer, type HistoryTurn } from "./assistant/engine";
import { isPublishCommand, parseConfirm } from "./assistant/intents";
import { makeDraft, previewText, publishDraft, type Draft } from "./assistant/publish";
import { buildContext } from "./assistant/tools";
import { BOT_TIMEZONE, aiLimits, botCallNames, isAiEnabled, isBotEnabled } from "./config";
import {
  CANCELLED_TEXT,
  DELEGATE_IN_GROUP,
  DELEGATE_PROMPT,
  FALLBACK_INTRO,
  ONLY_TEXT,
  QUESTION_LIMIT_TEXT,
  delegateConfirmText,
  examsText,
  linksText,
  menuText,
  parseGroupCommand,
  parseGroupTrigger,
  parseMenuChoice,
  type ExamLine,
  type MenuChoice,
} from "./menu";
import { enqueueReply } from "./outbox";
import { clip, maskPhone, phoneCandidates } from "./rules";
import type { ReceivedCallback } from "./webhook-schema";

type Db = SupabaseClient<Database>;

/** O que o webhook fez com o evento (vai na resposta HTTP e ajuda a depurar; sem dados pessoais). */
export type BotOutcome =
  | "ignored:not_message"
  | "ignored:from_me"
  | "ignored:status_or_broadcast"
  | "ignored:poll_vote"
  | "ignored:group_not_registered"
  | "ignored:group_not_called"
  | "ignored:group_cooldown"
  | "ignored:unknown_sender"
  | "ignored:duplicate"
  | "ignored:bot_disabled"
  | "ignored:fallback_cooldown"
  | "ignored:ai_limit"
  | "replied";

/** Conversa no privado: sem mensagem por 30 min, volta ao início. */
const SESSION_TIMEOUT_MS = 30 * 60_000;
/** Em grupo, o mesmo comando não é respondido de novo antes disso (evita flood). */
const GROUP_COOLDOWN_MS = 60_000;
/** "Não entendi" no privado no máximo uma vez por minuto (evita loop com outro robô). */
const FALLBACK_COOLDOWN_MS = 60_000;
const MAX_QUESTIONS_PER_DAY = 5;
const MAX_QUESTION_CHARS = 1500;

const LID = /^[\w.-]+@lid$/;

export async function handleIncoming(db: Db, evt: ReceivedCallback): Promise<BotOutcome> {
  if (evt.type !== "ReceivedCallback") return "ignored:not_message";
  if (evt.fromMe) return "ignored:from_me";
  if (evt.isStatusReply || evt.broadcast || evt.isNewsletter || evt.phone === "status@broadcast") {
    return "ignored:status_or_broadcast";
  }
  // Voto de enquete: módulo 10. Responde 200 e não faz nada por enquanto.
  if (evt.pollVote) return "ignored:poll_vote";
  if (!evt.phone) return "ignored:not_message";

  return evt.isGroup ? handleGroup(db, evt, evt.phone) : handlePrivate(db, evt, evt.phone);
}

// ---------------------------------------------------------------------------
// Grupo
// ---------------------------------------------------------------------------

async function handleGroup(db: Db, evt: ReceivedCallback, groupId: string): Promise<BotOutcome> {
  const { data: group } = await db
    .from("whatsapp_groups")
    .select("id, name, kind, semester_id, practical_group_id, practical_groups(name)")
    .eq("zapi_group_id", groupId)
    .eq("is_active", true)
    .maybeSingle();
  if (!group) return "ignored:group_not_registered";

  const text = evt.text?.message ?? "";
  let trigger = parseGroupTrigger(text, evt.connectedPhone, evt.mentioned, botCallNames());
  // Respondeu a uma mensagem do bot (como na Meta AI): também é chamado.
  let quoted: string | null = null;
  if (evt.referenceMessageId && text.trim()) {
    quoted = await botMessageText(db, groupId, evt.referenceMessageId);
    if (!trigger.called && quoted !== null) trigger = { called: true, command: text.trim() };
  }
  if (!trigger.called) return "ignored:group_not_called"; // conversa da turma não é gravada

  const author = evt.participantPhone || evt.participantLid || groupId;
  if (!(await logIncoming(db, evt, author, null, "text", text))) return "ignored:duplicate";
  if (!(await isBotEnabled(db))) return "ignored:bot_disabled";

  const { data: session } = await db.from("bot_sessions").select("context").eq("phone", groupId).maybeSingle();
  const ctx = asRecord(session?.context);
  const saveGroup = (extra: Record<string, unknown>) =>
    db.from("bot_sessions").upsert({
      phone: groupId,
      state: "group",
      context: { ...ctx, ...extra } as NonNullable<Json>,
      last_message_at: new Date().toISOString(),
    });

  const exact = parseMenuChoice(trigger.command);
  const isMenuCommand = !trigger.command || (exact !== null && exact !== "cancel");

  if (isMenuCommand) {
    const choice = parseGroupCommand(trigger.command);
    // Cooldown por grupo e comando: dez pessoas mandando "!provas" geram uma resposta.
    const last = asRecord(ctx.last);
    const lastAt = typeof last[choice] === "number" ? (last[choice] as number) : 0;
    if (Date.now() - lastAt < GROUP_COOLDOWN_MS) return "ignored:group_cooldown";
    await saveGroup({ last: { ...last, [choice]: Date.now() } });

    let reply: string;
    if (choice === "exams") {
      const scopeGroup = group.kind === "practical" ? group.practical_group_id : null;
      reply = examsText(
        await upcomingExams(db, group.semester_id, scopeGroup, group.kind === "general"),
        group.kind === "practical" ? (group.practical_groups?.name ?? null) : "turma toda",
      );
    } else if (choice === "links") {
      reply = linksText(await publishedLinks(db, group.semester_id), await portalLinksUrl(db, group.semester_id));
    } else if (choice === "delegate") {
      reply = DELEGATE_IN_GROUP;
    } else {
      reply = menuText({ group: true });
    }
    await sendReply(db, groupId, null, reply, `bot:group:${choice}`, "menu", evt.messageId);
    return "replied";
  }

  // Pergunta livre: anti-flood por pessoa e por grupo, e teto diário da IA.
  const limits = aiLimits();
  const authors = asRecord(ctx.authors);
  const lastAsk = typeof authors[author] === "number" ? (authors[author] as number) : 0;
  if (Date.now() - lastAsk < limits.groupAuthorCooldown * 1000) return "ignored:group_cooldown";
  const prunedAuthors = Object.fromEntries(
    Object.entries(authors).filter(([, t]) => typeof t === "number" && Date.now() - t < 3600_000),
  );
  await saveGroup({ authors: { ...prunedAuthors, [author]: Date.now() } });
  if ((await aiCount(db, { phone: groupId, sinceMs: 3600_000 })) >= limits.maxPerGroupHour) return "ignored:ai_limit";

  const digits = evt.participantPhone && /^\d{8,15}$/.test(evt.participantPhone) ? evt.participantPhone : null;
  const lid = evt.participantLid && LID.test(evt.participantLid) ? evt.participantLid : null;
  const student = digits || lid ? await findApprovedStudent(db, digits, lid) : null;

  const actx = await buildContext(db, {
    semesterId: group.semester_id,
    studentId: student?.id ?? null,
    practicalGroupId: group.kind === "practical" ? group.practical_group_id : (student?.groupId ?? null),
    practicalGroupName: group.kind === "practical" ? (group.practical_groups?.name ?? null) : (student?.groupName ?? null),
    allGroups: group.kind === "general" && !student?.groupId,
    isPrivate: false,
  });
  const useAi = (await isAiEnabled(db)) && (await withinDailyAi(db, student?.id ?? null));
  const answer = await answerQuestion(actx, trigger.command, { quoted, useAi });
  const reply = answer?.text ?? menuText({ group: true });
  await sendReply(db, groupId, student?.id ?? null, reply, `bot:group:ai:${answer?.mode ?? "menu"}`, answer ? "ai" : "menu", evt.messageId);
  logAnswer("grupo", answer);
  return "replied";
}

/** Texto de uma mensagem que o bot mandou neste grupo (null = não foi o bot). */
async function botMessageText(db: Db, groupId: string, messageId: string): Promise<string | null> {
  const { data } = await db
    .from("whatsapp_outbox")
    .select("payload")
    .eq("to_id", groupId)
    .eq("zapi_message_id", messageId)
    .maybeSingle();
  if (!data) return null;
  const msg = asRecord(data.payload).message;
  return typeof msg === "string" ? msg : "";
}

// ---------------------------------------------------------------------------
// Privado
// ---------------------------------------------------------------------------

type Student = {
  id: string;
  firstName: string;
  semesterId: string | null;
  groupId: string | null;
  groupName: string | null;
  phone: string;
  /** Delegado(a) ou admin: pode publicar pelo privado. */
  isStaff: boolean;
};

async function handlePrivate(db: Db, evt: ReceivedCallback, chatId: string): Promise<BotOutcome> {
  const lidCandidate = [evt.senderLid, evt.chatLid, chatId].find((v) => v && LID.test(v)) ?? null;
  const digits = /^\d{8,15}$/.test(chatId) ? chatId : null;

  // Só responde a aluno aprovado. Desconhecido: silêncio, e nada é gravado.
  const student = await findApprovedStudent(db, digits, lidCandidate);
  if (!student) {
    console.info(`[whatsapp] privado ignorado: remetente não é aluno aprovado (${maskPhone(chatId)})`);
    return "ignored:unknown_sender";
  }

  const text = (evt.text?.message ?? "").trim();
  const kind = text ? "text" : evt.audio ? "audio" : "other";
  if (!(await logIncoming(db, evt, chatId, student.id, kind, text || null))) return "ignored:duplicate";
  if (!(await isBotEnabled(db))) return "ignored:bot_disabled";

  const { data: session } = await db
    .from("bot_sessions")
    .select("state, context, last_message_at")
    .eq("phone", chatId)
    .maybeSingle();
  const fresh = session && Date.now() - new Date(session.last_message_at).getTime() < SESSION_TIMEOUT_MS;
  const state = fresh ? session.state : "idle";
  const ctx = fresh ? asRecord(session?.context) : {};

  const save = (next: string, extra: Record<string, unknown> = {}) =>
    db.from("bot_sessions").upsert({
      phone: chatId,
      student_id: student.id,
      state: next,
      context: { ...ctx, ...extra } as NonNullable<Json>,
      last_message_at: new Date().toISOString(),
    });

  if (!text) {
    await save(state === "awaiting_question" ? "awaiting_question" : "idle");
    await sendReply(db, chatId, student.id, ONLY_TEXT, "bot:dm:only_text");
    return "replied";
  }

  // Representação publicando pelo privado: prévia → "OK" → portal + grupo.
  if (student.isStaff) {
    if (state === "awaiting_publish_ok" && ctx.draft) {
      const confirm = parseConfirm(text);
      if (confirm === "ok") {
        const reply = await publishDraft(db, student.id, ctx.draft as Draft);
        await save("idle", { draft: null });
        await sendReply(db, chatId, student.id, reply, "bot:dm:publish");
        return "replied";
      }
      if (confirm === "cancel") {
        await save("idle", { draft: null });
        await sendReply(db, chatId, student.id, "Tudo bem, não publiquei nada.", "bot:dm:publish_cancel");
        return "replied";
      }
      // Qualquer outro texto: é a versão corrigida (vira nova prévia).
      return draftReply(db, chatId, student, text, save);
    }
    if (isPublishCommand(text)) return draftReply(db, chatId, student, text, save);
  }

  const choice = parseMenuChoice(text);

  // Esperando a dúvida para o delegado: qualquer texto que não seja "0"/"cancelar" vira a pergunta.
  if (state === "awaiting_question") {
    if (choice === "menu" || choice === "cancel") {
      await save("idle");
      await sendReply(db, chatId, student.id, CANCELLED_TEXT, "bot:dm:cancel");
      return "replied";
    }
    const reply = await createQuestion(db, student, text);
    await save("idle");
    await sendReply(db, chatId, student.id, reply, "bot:dm:delegate");
    return "replied";
  }

  // Texto livre: a secretária (IA + dados do portal) responde.
  if (!choice) {
    const history = Array.isArray(ctx.history) ? (ctx.history as HistoryTurn[]).slice(-3) : [];
    const actx = await buildContext(db, {
      semesterId: student.semesterId,
      studentId: student.id,
      practicalGroupId: student.groupId,
      practicalGroupName: student.groupName,
      allGroups: false,
      isPrivate: true,
    });
    const useAi = (await isAiEnabled(db)) && (await withinDailyAi(db, student.id));
    const answer = await answerQuestion(actx, text, { history, useAi });
    if (answer) {
      const turn: HistoryTurn = { q: text.slice(0, 400), a: answer.text.slice(0, 600) };
      await save("menu", { history: [...history, turn].slice(-3) });
      await sendReply(db, chatId, student.id, answer.text, `bot:dm:ai:${answer.mode}`, "ai");
      logAnswer("privado", answer);
      return "replied";
    }
  }

  if (!choice || choice === "cancel") {
    const lastFallback = typeof ctx.fallbackAt === "number" ? ctx.fallbackAt : 0;
    if (Date.now() - lastFallback < FALLBACK_COOLDOWN_MS) {
      await save("menu");
      return "ignored:fallback_cooldown";
    }
    await save("menu", { fallbackAt: Date.now() });
    await sendReply(db, chatId, student.id, menuText({ intro: FALLBACK_INTRO }), "bot:dm:fallback");
    return "replied";
  }

  const reply = await answerChoice(db, choice, student);
  await save(choice === "delegate" ? "awaiting_question" : "menu");
  await sendReply(db, chatId, student.id, reply, `bot:dm:${choice}`);
  return "replied";
}

const STAFF_PUBLISH_HINT = [
  "*Representação:* publique daqui mesmo, por exemplo:",
  "_aviso: amanhã não tem aula de Bioquímica_",
  "_P1 de Anatomia dia 20/12 às 8h, cai: membros superiores_",
  "_matéria da P2 de Bioquímica: glicólise, ciclo de Krebs_",
  "_entrega do trabalho de Histologia dia 18/12_",
  "Eu mostro uma prévia e só publico depois do seu *OK*.",
].join("\n");

type SaveFn = (next: string, extra?: Record<string, unknown>) => PromiseLike<unknown>;

async function draftReply(db: Db, chatId: string, student: Student, text: string, save: SaveFn): Promise<BotOutcome> {
  const res = await makeDraft(db, text);
  if (!res.ok) {
    if (res.reason === "pergunta") {
      await save("idle", { draft: null });
      // Era uma pergunta: segue o fluxo normal de resposta.
      const actx = await buildContext(db, {
        semesterId: student.semesterId,
        studentId: student.id,
        practicalGroupId: student.groupId,
        practicalGroupName: student.groupName,
        allGroups: false,
        isPrivate: true,
      });
      const answer = await answerQuestion(actx, text, { useAi: await isAiEnabled(db) });
      await sendReply(db, chatId, student.id, answer?.text ?? menuText({ firstName: student.firstName }), "bot:dm:ai:staff", "ai");
      return "replied";
    }
    const msg =
      res.reason === "sem_semestre"
        ? "Não há semestre ativo no portal, então não dá para publicar."
        : (res.message ?? "Não consegui montar a publicação. Tente escrever de novo ou use o painel.");
    await sendReply(db, chatId, student.id, msg, "bot:dm:publish_error");
    return "replied";
  }
  await save("awaiting_publish_ok", { draft: res.draft });
  await sendReply(db, chatId, student.id, previewText(res.draft), "bot:dm:publish_preview");
  return "replied";
}

async function answerChoice(db: Db, choice: MenuChoice, s: Student): Promise<string> {
  switch (choice) {
    case "exams":
      if (!s.semesterId) return "Não há semestre ativo no portal agora.";
      return examsText(await upcomingExams(db, s.semesterId, s.groupId, false), s.groupName);
    case "links":
      return linksText(await publishedLinks(db, s.semesterId), s.semesterId ? await portalLinksUrl(db, s.semesterId) : null);
    case "delegate":
      return DELEGATE_PROMPT;
    default:
      return s.isStaff ? `${menuText({ firstName: s.firstName })}\n\n${STAFF_PUBLISH_HINT}` : menuText({ firstName: s.firstName });
  }
}

async function createQuestion(db: Db, s: Student, text: string): Promise<string> {
  const since = new Date(Date.now() - 24 * 3600_000).toISOString();
  const { count } = await db
    .from("delegate_questions")
    .select("id", { count: "exact", head: true })
    .eq("student_id", s.id)
    .gte("created_at", since);
  if ((count ?? 0) >= MAX_QUESTIONS_PER_DAY) return QUESTION_LIMIT_TEXT;

  const { data, error } = await db
    .from("delegate_questions")
    .insert({ student_id: s.id, phone: s.phone, question: text.slice(0, MAX_QUESTION_CHARS) })
    .select("id")
    .single();
  if (error || !data) {
    console.error("[whatsapp] não registrou a dúvida:", error?.message);
    return "Não consegui registrar sua dúvida agora. Tente de novo em alguns minutos.";
  }
  return delegateConfirmText(data.id.slice(0, 6).toUpperCase());
}

/**
 * Acha o aluno pelo número (com e sem o 9 do Brasil) ou pelo id "@lid".
 * Achou pelo número e veio um lid novo? Guarda o lid (o WhatsApp pode esconder o número depois).
 */
async function findApprovedStudent(db: Db, digits: string | null, lid: string | null): Promise<Student | null> {
  type Row = { student_id: string; phone_e164: string | null; whatsapp_lid: string | null };
  let row: Row | null = null;

  const candidates = digits ? phoneCandidates(digits) : [];
  if (candidates.length) {
    const { data } = await db
      .from("student_private")
      .select("student_id, phone_e164, whatsapp_lid")
      .in("phone_e164", candidates)
      .limit(1);
    row = data?.[0] ?? null;
  }
  if (!row && lid) {
    const { data } = await db
      .from("student_private")
      .select("student_id, phone_e164, whatsapp_lid")
      .eq("whatsapp_lid", lid)
      .maybeSingle();
    row = data;
  }
  if (!row) return null;

  const { data: profile } = await db
    .from("profiles")
    .select("id, full_name, display_name, status, role")
    .eq("id", row.student_id)
    .maybeSingle();
  if (!profile || profile.status !== "approved") return null;

  if (lid && !row.whatsapp_lid) {
    // unique: se outro aluno já tem esse lid, só não grava.
    await db.from("student_private").update({ whatsapp_lid: lid }).eq("student_id", row.student_id);
  }

  const { data: semester } = await db.from("semesters").select("id").eq("is_active", true).maybeSingle();
  let groupId: string | null = null;
  let groupName: string | null = null;
  if (semester) {
    const { data: member } = await db
      .from("semester_members")
      .select("practical_group_id, practical_groups(name)")
      .eq("semester_id", semester.id)
      .eq("student_id", profile.id)
      .maybeSingle();
    groupId = member?.practical_group_id ?? null;
    groupName = member?.practical_groups?.name ?? null;
  }

  return {
    id: profile.id,
    firstName: (profile.display_name || profile.full_name).trim().split(/\s+/)[0] || "",
    semesterId: semester?.id ?? null,
    groupId,
    groupName,
    phone: row.phone_e164 ?? (digits ? `+${digits}` : (lid ?? "")),
    isStaff: profile.role === "delegate" || profile.role === "admin",
  };
}

// ---------------------------------------------------------------------------
// Conteúdo (só dados públicos para a turma: calendário e links)
// ---------------------------------------------------------------------------

const weekday = new Intl.DateTimeFormat("pt-BR", { timeZone: BOT_TIMEZONE, weekday: "short" });
const dayMonth = new Intl.DateTimeFormat("pt-BR", { timeZone: BOT_TIMEZONE, day: "2-digit", month: "2-digit" });
const hourMin = new Intl.DateTimeFormat("pt-BR", { timeZone: BOT_TIMEZONE, hour: "2-digit", minute: "2-digit" });

function when(iso: string, allDay: boolean): string {
  const d = new Date(iso);
  const base = `${weekday.format(d).replace(".", "")} ${dayMonth.format(d)}`;
  return allDay ? base : `${base} às ${hourMin.format(d)}`;
}

/**
 * Próximas provas do semestre. groupId = grupo prático do aluno/subgrupo (provas da turma
 * toda + as do grupo). allGroups = grupo geral do WhatsApp: mostra todas, com o nome do grupo.
 */
async function upcomingExams(db: Db, semesterId: string, groupId: string | null, allGroups: boolean): Promise<ExamLine[]> {
  let q = db
    .from("calendar_events")
    .select("title, starts_at, all_day, location, practical_group_id, practical_groups(name)")
    .eq("semester_id", semesterId)
    .eq("kind", "prova")
    .is("canceled_at", null)
    .gte("starts_at", new Date(Date.now() - 6 * 3600_000).toISOString())
    .order("starts_at")
    .limit(6);
  if (!allGroups) {
    q = groupId ? q.or(`practical_group_id.is.null,practical_group_id.eq.${groupId}`) : q.is("practical_group_id", null);
  }
  const { data } = await q;
  return (data ?? []).map((e) => ({
    when: when(e.starts_at, e.all_day),
    title: clip(e.title, 80),
    group: allGroups ? (e.practical_groups?.name ?? null) : null,
    location: e.location ? clip(e.location, 40) : null,
  }));
}

async function publishedLinks(db: Db, semesterId: string | null) {
  let q = db
    .from("quick_links")
    .select("title, url")
    .eq("is_published", true)
    .not("url", "is", null)
    .order("category")
    .order("sort_order")
    .limit(8);
  q = semesterId ? q.or(`semester_id.is.null,semester_id.eq.${semesterId}`) : q.is("semester_id", null);
  const { data } = await q;
  return (data ?? []).filter((l): l is { title: string; url: string } => Boolean(l.url)).map((l) => ({ title: clip(l.title, 60), url: l.url }));
}

async function portalLinksUrl(db: Db, semesterId: string): Promise<string | null> {
  const base = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/+$/, "");
  if (!base) return null;
  const { data } = await db.from("semesters").select("code").eq("id", semesterId).maybeSingle();
  return data ? `${base}/${data.code}/utilidades` : null;
}

// ---------------------------------------------------------------------------
// Registro e saída
// ---------------------------------------------------------------------------

/** Grava a mensagem recebida. false = o mesmo messageId já chegou (a Z-API reenviou o webhook). */
async function logIncoming(
  db: Db,
  evt: ReceivedCallback,
  phone: string,
  studentId: string | null,
  kind: string,
  body: string | null,
): Promise<boolean> {
  const { error } = await db.from("bot_messages").insert({
    phone,
    student_id: studentId,
    direction: "in",
    kind,
    body: body ? body.slice(0, 2000) : null,
    zapi_message_id: evt.messageId ?? null,
  });
  if (error?.code === "23505") return false;
  if (error) console.error("[whatsapp] não gravou a mensagem recebida:", error.message);
  return true;
}

async function sendReply(
  db: Db,
  toId: string,
  studentId: string | null,
  message: string,
  source: string,
  kind: "menu" | "ai" = "menu",
  replyTo?: string | null,
) {
  const queued = await enqueueReply(db, toId, message, source, replyTo);
  if (!queued) return;
  await db.from("bot_messages").insert({
    phone: toId,
    student_id: studentId,
    direction: "out",
    kind,
    body: message.slice(0, 2000),
  });
}

// ---------------------------------------------------------------------------
// IA: contexto, tetos e log
// ---------------------------------------------------------------------------

/** Respostas da IA já dadas (bot_messages kind 'ai'). */
async function aiCount(db: Db, f: { phone?: string; studentId?: string; sinceMs: number }): Promise<number> {
  let q = db
    .from("bot_messages")
    .select("id", { count: "exact", head: true })
    .eq("direction", "out")
    .eq("kind", "ai")
    .gte("created_at", new Date(Date.now() - f.sinceMs).toISOString());
  if (f.phone) q = q.eq("phone", f.phone);
  if (f.studentId) q = q.eq("student_id", f.studentId);
  const { count } = await q;
  return count ?? 0;
}

/** Dentro do teto diário geral e do aluno? Fora dele, o bot usa só atalhos e menu. */
async function withinDailyAi(db: Db, studentId: string | null): Promise<boolean> {
  const limits = aiLimits();
  const day = 24 * 3600_000;
  if ((await aiCount(db, { sinceMs: day })) >= limits.maxPerDay) return false;
  if (studentId && (await aiCount(db, { studentId, sinceMs: day })) >= limits.maxPerStudentDay) return false;
  return true;
}

function logAnswer(where: string, a: Answer | null) {
  if (!a) return console.info(`[ia] ${where}: sem IA, menu`);
  console.info(
    `[ia] ${where}: modo=${a.mode} provedor=${a.provider ?? "-"} ferramentas=${a.tools.join(",") || "-"}${a.rejected?.length ? ` barrado=${a.rejected.join(",")}` : ""}`,
  );
}

function asRecord(v: unknown): Record<string, unknown> {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
}
