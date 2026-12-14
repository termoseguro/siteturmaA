import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database, Json } from "@/types/database";
import { fmtWhen, localParts } from "./assistant/tools";
import { clip } from "./rules";

/**
 * Disparos automáticos nos grupos. Roda dentro do cron do bot (a cada minuto).
 * A representação só publica no portal; o resto anda sozinho.
 *
 * Regras anti-banimento (plano, seção 6):
 * - Só em grupos, nunca no privado; tudo pela whatsapp_outbox (intervalo,
 *   tetos e janela de silêncio continuam valendo no drenador).
 * - Vários itens viram uma mensagem só por grupo.
 * - Teto de disparos automáticos por grupo por dia (AUTO_MAX_PER_GROUP_DAY).
 * - Cada disparo tem chave única em bot_auto_posts: nunca repete.
 */

type Db = SupabaseClient<Database>;

export const AUTOMATIONS = {
  weekly: { label: "Resumo da semana", hint: "Domingo às 19h: provas, entregas, reuniões e prazos da semana." },
  eve: { label: "Véspera de prova", hint: "Às 18h do dia anterior, no grupo de quem faz a prova." },
  calendar: { label: "Agenda atualizada", hint: "Prova, entrega, feriado ou aula extra criada, alterada ou cancelada." },
  meeting: { label: "Reuniões", hint: "Quando uma reunião é marcada e às 8h do dia dela." },
  fund: { label: "Vaquinhas", hint: "Quando abre e na véspera do prazo." },
  birthday: { label: "Aniversariantes", hint: "Às 8h, uma mensagem com todos do dia." },
} as const;
export type AutomationKind = keyof typeof AUTOMATIONS;

/** Espera antes de anunciar algo novo: dá tempo de corrigir um erro de digitação. */
const SETTLE_MS = 10 * 60_000;
const CHANGE_WINDOW_MS = 48 * 3600_000;

function intEnv(name: string, fallback: number): number {
  const n = Number.parseInt(process.env[name] ?? "", 10);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

export async function automationSettings(db: Db): Promise<Record<AutomationKind, boolean>> {
  const { data } = await db.from("app_settings").select("value").eq("key", "bot_automations").maybeSingle();
  const v = (data?.value && typeof data.value === "object" && !Array.isArray(data.value) ? data.value : {}) as Record<string, Json>;
  return Object.fromEntries(Object.keys(AUTOMATIONS).map((k) => [k, v[k] !== false])) as Record<AutomationKind, boolean>;
}

// ---------------------------------------------------------------------------
// Datas no fuso da turma
// ---------------------------------------------------------------------------

const pad = (n: number) => String(n).padStart(2, "0");

/** "2026-12-14" no fuso da turma, `addDays` dias depois de `now`. */
function localYmd(now: Date, addDays = 0): string {
  const p = localParts(new Date(now.getTime() + addDays * 86_400_000));
  return `${p.y}-${pad(p.m)}-${pad(p.d)}`;
}

/** Instante UTC da meia-noite local de `now` + `addDays`. */
function localMidnight(now: Date, addDays = 0): Date {
  const p = localParts(now);
  const asUtc = Date.UTC(p.y, p.m - 1, p.d, Number(p.hh), Number(p.mm));
  const offset = asUtc - Math.floor(now.getTime() / 60_000) * 60_000; // fuso em ms (ex.: -3 h)
  return new Date(Date.UTC(p.y, p.m - 1, p.d + addDays) - offset);
}

const dm = (ymd: string) => `${ymd.slice(8, 10)}/${ymd.slice(5, 7)}`;

// ---------------------------------------------------------------------------
// Destinos e fila
// ---------------------------------------------------------------------------

type Group = { zapi: string; kind: "general" | "practical"; practicalGroupId: string | null; name: string };
type Semester = { id: string; code: string; label: string };

async function loadTargets(db: Db): Promise<{ semester: Semester; groups: Group[] } | null> {
  const { data: semester } = await db.from("semesters").select("id, code, label").eq("is_active", true).maybeSingle();
  if (!semester) return null;
  const { data } = await db
    .from("whatsapp_groups")
    .select("zapi_group_id, kind, practical_group_id, name")
    .eq("semester_id", semester.id)
    .eq("is_active", true);
  const groups = (data ?? []).map((g) => ({ zapi: g.zapi_group_id, kind: g.kind, practicalGroupId: g.practical_group_id, name: g.name }));
  return groups.length ? { semester, groups } : null;
}

const generals = (groups: Group[]) => groups.filter((g) => g.kind === "general");

/** Para onde vai algo de um grupo prático: subgrupo dele, ou o grupo geral se não houver. */
function groupsFor(groups: Group[], practicalGroupId: string | null): Group[] {
  if (!practicalGroupId) return generals(groups);
  const sub = groups.filter((g) => g.kind === "practical" && g.practicalGroupId === practicalGroupId);
  return sub.length ? sub : generals(groups);
}

/** Reserva a chave. false = já disparado antes. */
async function claim(db: Db, key: string, kind: AutomationKind): Promise<boolean> {
  const { error } = await db.from("bot_auto_posts").insert({ key, kind });
  if (!error) return true;
  if (error.code !== "23505") console.error("[auto] não reservou", key, error.message);
  return false;
}

async function unclaim(db: Db, keys: string[]) {
  if (keys.length) await db.from("bot_auto_posts").delete().in("key", keys);
}

class Poster {
  queued = 0;
  private sentToday = new Map<string, number>();
  constructor(
    private db: Db,
    private maxPerGroupDay: number,
  ) {}

  private async countToday(groupId: string): Promise<number> {
    const cached = this.sentToday.get(groupId);
    if (cached !== undefined) return cached;
    const { count } = await this.db
      .from("whatsapp_outbox")
      .select("id", { count: "exact", head: true })
      .eq("to_id", groupId)
      .like("source", "auto:%")
      .gte("created_at", new Date(Date.now() - 24 * 3600_000).toISOString());
    this.sentToday.set(groupId, count ?? 0);
    return count ?? 0;
  }

  /** Enfileira no grupo. `keys` são devolvidas se não couber ou falhar (tenta de novo depois). */
  async post(group: Group, kind: AutomationKind, message: string, keys: string[], priority = 6): Promise<boolean> {
    if ((await this.countToday(group.zapi)) >= this.maxPerGroupDay) {
      console.warn(`[auto] teto diário do grupo ${group.name}: ${kind} fica para depois`);
      await unclaim(this.db, keys);
      return false;
    }
    const { error } = await this.db.from("whatsapp_outbox").insert({
      to_id: group.zapi,
      kind: "text",
      payload: { phone: group.zapi, message },
      priority,
      is_reply: false,
      source: `auto:${kind}`,
      status: "pending",
    });
    if (error) {
      console.error(`[auto] não enfileirou ${kind}:`, error.message);
      await unclaim(this.db, keys);
      return false;
    }
    this.sentToday.set(group.zapi, (this.sentToday.get(group.zapi) ?? 0) + 1);
    this.queued++;
    return true;
  }
}

function portal(semester: Semester, path: string): string | null {
  const base = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/+$/, "");
  return base ? `${base}/${semester.code}${path}` : null;
}

const withLink = (lines: string[], url: string | null, label: string) => [...lines, ...(url ? ["", `${label}: ${url}`] : [])].join("\n");

const KIND_LABEL: Record<string, string> = { prova: "Prova", entrega: "Entrega", feriado: "Feriado", aula_extra: "Aula extra", outro: "Evento" };

// ---------------------------------------------------------------------------
// Execução
// ---------------------------------------------------------------------------

export type AutomationResult = { queued: number; ran: AutomationKind[] };

export async function runAutomations(db: Db, now = new Date()): Promise<AutomationResult> {
  const result: AutomationResult = { queued: 0, ran: [] };
  const settings = await automationSettings(db);
  if (!Object.values(settings).some(Boolean)) return result;
  const targets = await loadTargets(db);
  if (!targets) return result;

  const poster = new Poster(db, intEnv("AUTO_MAX_PER_GROUP_DAY", 6));
  const hour = Number(localParts(now).hh);
  const wd = localParts(now).wd;
  const minute = now.getUTCMinutes();
  const ctx = { db, now, poster, ...targets };

  const jobs: [AutomationKind, boolean, (c: typeof ctx) => Promise<void>][] = [
    ["birthday", hour >= 8 && hour < 11, birthdays],
    ["meeting", true, meetings],
    ["calendar", minute % 5 === 0, calendarChanges],
    ["fund", minute % 5 === 0 || (hour >= 18 && hour < 21), funds],
    ["eve", hour >= 18 && hour < 21, eveOfExam],
    ["weekly", wd === 0 && hour >= 19 && hour < 21, weekly],
  ];
  for (const [kind, due, job] of jobs) {
    if (!settings[kind] || !due) continue;
    try {
      await job(ctx);
      result.ran.push(kind);
    } catch (e) {
      console.error(`[auto] ${kind} falhou:`, e instanceof Error ? e.message : e);
    }
  }
  result.queued = poster.queued;
  return result;
}

type Ctx = { db: Db; now: Date; poster: Poster; semester: Semester; groups: Group[] };

/** Domingo à noite: o que vem de segunda a domingo. */
async function weekly({ db, now, poster, semester, groups }: Ctx) {
  const from = localMidnight(now, 1);
  const to = localMidnight(now, 8);
  const [{ data: events }, { data: meetingsRows }, { data: fundRows }] = await Promise.all([
    db
      .from("calendar_events")
      .select("title, kind, starts_at, all_day, location, practical_group_id, subjects(name), practical_groups(name)")
      .eq("semester_id", semester.id)
      .is("canceled_at", null)
      .in("kind", ["prova", "entrega", "feriado", "aula_extra"])
      .gte("starts_at", from.toISOString())
      .lt("starts_at", to.toISOString())
      .order("starts_at")
      .limit(40),
    db
      .from("meetings")
      .select("title, starts_at, location")
      .eq("semester_id", semester.id)
      .eq("status", "agendada")
      .gte("starts_at", from.toISOString())
      .lt("starts_at", to.toISOString())
      .order("starts_at"),
    db
      .from("funds")
      .select("title, deadline")
      .eq("semester_id", semester.id)
      .eq("status", "open")
      .gte("deadline", from.toISOString())
      .lt("deadline", to.toISOString()),
  ]);
  const ymd = localYmd(now);
  const range = `${dm(localYmd(now, 1))} a ${dm(localYmd(now, 7))}`;

  for (const g of groups) {
    const evs = (events ?? []).filter((e) =>
      g.kind === "general" ? true : e.practical_group_id === null || e.practical_group_id === g.practicalGroupId,
    );
    const lines = evs.map((e) => {
      const tag = g.kind === "general" && e.practical_groups?.name ? ` _(${e.practical_groups.name})_` : "";
      return `• ${KIND_LABEL[e.kind]}: ${clip(e.title, 80)}, ${fmtWhen(e.starts_at, e.all_day)}${e.location ? `, ${clip(e.location, 30)}` : ""}${tag}`;
    });
    if (g.kind === "general") {
      for (const m of meetingsRows ?? []) lines.push(`• Reunião: ${clip(m.title, 80)}, ${fmtWhen(m.starts_at)}`);
      for (const f of fundRows ?? []) if (f.deadline) lines.push(`• Prazo da vaquinha: ${clip(f.title, 80)}, ${fmtWhen(f.deadline, true)}`);
    }
    const key = `weekly:${ymd}:${g.zapi}`;
    if (!(await claim(db, key, "weekly"))) continue;
    if (!lines.length) continue; // semana tranquila: não manda nada (e não tenta de novo)
    const msg = withLink([`🗓️ *Semana da turma* (${range})`, "", ...lines], portal(semester, "/calendario"), "Agenda completa");
    await poster.post(g, "weekly", msg, [key]);
  }
}

/** 18h: provas de amanhã, no grupo de quem faz. */
async function eveOfExam({ db, now, poster, semester, groups }: Ctx) {
  const { data } = await db
    .from("calendar_events")
    .select("title, starts_at, all_day, location, practical_group_id, subjects(name), practical_groups(name)")
    .eq("semester_id", semester.id)
    .eq("kind", "prova")
    .is("canceled_at", null)
    .gte("starts_at", localMidnight(now, 1).toISOString())
    .lt("starts_at", localMidnight(now, 2).toISOString())
    .order("starts_at");
  if (!data?.length) return;
  const byGroup = new Map<string, { g: Group; lines: string[] }>();
  for (const e of data) {
    for (const g of groupsFor(groups, e.practical_group_id)) {
      const entry = byGroup.get(g.zapi) ?? { g, lines: [] };
      const hourText = e.all_day ? "" : `, ${fmtWhen(e.starts_at).split(" às ")[1]}`;
      const tag = g.kind === "general" && e.practical_groups?.name ? ` _(${e.practical_groups.name})_` : "";
      entry.lines.push(`• ${clip(e.title, 80)}${hourText}${e.location ? `, ${clip(e.location, 30)}` : ""}${tag}`);
      byGroup.set(g.zapi, entry);
    }
  }
  const ymd = localYmd(now);
  for (const { g, lines } of byGroup.values()) {
    const key = `eve:${ymd}:${g.zapi}`;
    if (!(await claim(db, key, "eve"))) continue;
    const msg = withLink(["⏰ *Amanhã tem prova*", ...lines, "", "Boa prova pra todo mundo! 🍀"], portal(semester, "/calendario"), "Agenda");
    await poster.post(g, "eve", msg, [key], 5);
  }
}

/** Prova/entrega/feriado/aula extra criada, alterada ou cancelada (com 10 min de folga para correções). */
async function calendarChanges({ db, now, poster, semester, groups }: Ctx) {
  const { data } = await db
    .from("calendar_events")
    .select("id, title, kind, starts_at, all_day, location, canceled_at, ics_sequence, updated_at, practical_group_id, practical_groups(name)")
    .eq("semester_id", semester.id)
    .in("kind", ["prova", "entrega", "feriado", "aula_extra"])
    .gte("updated_at", new Date(now.getTime() - CHANGE_WINDOW_MS).toISOString())
    .lte("updated_at", new Date(now.getTime() - SETTLE_MS).toISOString())
    .gte("starts_at", now.toISOString())
    .order("starts_at")
    .limit(30);
  // Prova da "Matéria das provas" que já foi para o grupo pela própria prova (site com
  // "Avisar no grupo" ou publicação pelo privado): não repete como "Agenda atualizada".
  // Se a mudança veio só pela Agenda (sem aviso da prova), segue o aviso normal.
  const provas = new Map((data ?? []).filter((e) => e.kind === "prova").map((e) => [e.id, e.updated_at]));
  const notifiedByExam = new Set<string>();
  if (provas.size) {
    const { data: exams } = await db.from("exams").select("id, calendar_event_id").in("calendar_event_id", [...provas.keys()]);
    for (const ex of exams ?? []) {
      const changedAt = ex.calendar_event_id ? provas.get(ex.calendar_event_id) : undefined;
      if (!changedAt) continue;
      // Aviso da prova enfileirado perto da última mudança do evento = a mesma edição.
      const { count } = await db
        .from("whatsapp_outbox")
        .select("id", { count: "exact", head: true })
        .like("source", `exam:${ex.id}:%`)
        .gte("created_at", new Date(Date.parse(changedAt) - 5 * 60_000).toISOString());
      if ((count ?? 0) > 0) notifiedByExam.add(ex.calendar_event_id!);
    }
  }
  const byGroup = new Map<string, { g: Group; lines: string[]; keys: string[] }>();
  for (const e of data ?? []) {
    if (notifiedByExam.has(e.id)) continue;
    const key = `event:${e.id}:${e.ics_sequence}:${e.canceled_at ? "x" : "ok"}`;
    if (!(await claim(db, key, "calendar"))) continue;
    // Criado e cancelado antes de ser anunciado: ninguém precisa saber.
    if (e.canceled_at && e.ics_sequence <= 1) continue;
    const verb = e.canceled_at ? "❌ Cancelado" : e.ics_sequence === 0 ? "🆕 Novo" : "✏️ Mudou";
    for (const g of groupsFor(groups, e.practical_group_id)) {
      const entry = byGroup.get(g.zapi) ?? { g, lines: [], keys: [] };
      const tag = g.kind === "general" && e.practical_groups?.name ? ` _(${e.practical_groups.name})_` : "";
      entry.lines.push(
        `${verb}: ${KIND_LABEL[e.kind]} ${clip(e.title, 80)}, ${fmtWhen(e.starts_at, e.all_day)}${e.location ? `, ${clip(e.location, 30)}` : ""}${tag}`,
      );
      entry.keys.push(key);
      byGroup.set(g.zapi, entry);
    }
  }
  for (const { g, lines, keys } of byGroup.values()) {
    const msg = withLink(["📅 *Agenda atualizada*", ...lines], portal(semester, "/calendario"), "Agenda");
    await poster.post(g, "calendar", msg, keys, 5);
  }
}

/** Reunião marcada (convocação) e lembrete às 8h do dia. */
async function meetings({ db, now, poster, semester, groups }: Ctx) {
  const { data } = await db
    .from("meetings")
    .select("id, title, starts_at, location, created_at")
    .eq("semester_id", semester.id)
    .eq("status", "agendada")
    .gte("starts_at", now.toISOString())
    .order("starts_at")
    .limit(5);
  const hour = Number(localParts(now).hh);
  const today = localYmd(now);
  for (const m of data ?? []) {
    const created = new Date(m.created_at).getTime();
    const url = portal(semester, `/reunioes/${m.id}`);
    const where = m.location ? `, ${clip(m.location, 60)}` : "";
    if (now.getTime() - created > SETTLE_MS && now.getTime() - created < 7 * 86_400_000) {
      const key = `meeting:${m.id}`;
      if (await claim(db, key, "meeting")) {
        const msg = withLink([`📣 *Reunião marcada*: ${clip(m.title, 90)}`, `${fmtWhen(m.starts_at)}${where}`], url, "Pauta e sugestões");
        for (const g of generals(groups)) await poster.post(g, "meeting", msg, [key]);
      }
    }
    if (localYmd(new Date(m.starts_at)) === today && hour >= 8) {
      const key = `meeting-day:${m.id}`;
      if (await claim(db, key, "meeting")) {
        const msg = withLink([`📣 *Hoje tem reunião*: ${clip(m.title, 90)}`, `${fmtWhen(m.starts_at)}${where}`], url, "Pauta");
        for (const g of generals(groups)) await poster.post(g, "meeting", msg, [key], 5);
      }
    }
  }
}

/** Vaquinha aberta e véspera do prazo. */
async function funds({ db, now, poster, semester, groups }: Ctx) {
  const { data } = await db
    .from("funds")
    .select("id, title, amount_per_person, currency, deadline, created_at")
    .eq("semester_id", semester.id)
    .eq("status", "open")
    .limit(10);
  const hour = Number(localParts(now).hh);
  const tomorrow = localYmd(now, 1);
  const money = (n: number, cur: string) =>
    cur === "BRL" ? `R$ ${n.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}` : cur === "USD" ? `US$ ${n.toLocaleString("pt-BR")}` : `₲ ${n.toLocaleString("pt-BR")}`;
  for (const f of data ?? []) {
    const url = portal(semester, `/vaquinhas/${f.id}`);
    const value = f.amount_per_person ? `${money(Number(f.amount_per_person), f.currency)} por pessoa` : "valor livre";
    const created = new Date(f.created_at).getTime();
    if (now.getTime() - created > SETTLE_MS && now.getTime() - created < 7 * 86_400_000) {
      const key = `fund:${f.id}`;
      if (await claim(db, key, "fund")) {
        const lines = [`💰 *Vaquinha aberta*: ${clip(f.title, 90)}`, `${value}${f.deadline ? `, até ${fmtWhen(f.deadline, true)}` : ""}`];
        for (const g of generals(groups)) await poster.post(g, "fund", withLink(lines, url, "Pix e detalhes"), [key]);
      }
    }
    if (f.deadline && hour >= 18 && localYmd(new Date(f.deadline)) === tomorrow) {
      const key = `fund-deadline:${f.id}`;
      if (await claim(db, key, "fund")) {
        const lines = [`⏳ *Amanhã acaba o prazo da vaquinha*: ${clip(f.title, 90)}`, value];
        for (const g of generals(groups)) await poster.post(g, "fund", withLink(lines, url, "Pix e detalhes"), [key]);
      }
    }
  }
}

/** 8h: aniversariantes do dia (só dia/mês; nunca a idade). */
async function birthdays({ db, now, poster, semester, groups }: Ctx) {
  const p = localParts(now);
  const key = `birthday:${localYmd(now)}`;
  const { data: members } = await db
    .from("semester_members")
    .select("student_id, profiles!inner(full_name, display_name, status)")
    .eq("semester_id", semester.id)
    .eq("profiles.status", "approved");
  const ids = (members ?? []).map((m) => m.student_id);
  if (!ids.length) return;
  const { data: priv } = await db.from("student_private").select("student_id, birth_date").in("student_id", ids).not("birth_date", "is", null);
  const todayIds = new Set(
    (priv ?? []).filter((r) => r.birth_date && r.birth_date.slice(5) === `${pad(p.m)}-${pad(p.d)}`).map((r) => r.student_id),
  );
  if (!todayIds.size) return;
  const { data: already } = await db.from("birthday_greetings").select("student_id").eq("year", p.y).in("student_id", [...todayIds]);
  const done = new Set((already ?? []).map((r) => r.student_id));
  const names = (members ?? [])
    .filter((m) => todayIds.has(m.student_id) && !done.has(m.student_id))
    .map((m) => (m.profiles.display_name || m.profiles.full_name).trim());
  if (!names.length) return;
  if (!(await claim(db, key, "birthday"))) return;
  const list = names.length === 1 ? `*${names[0]}*` : `${names.slice(0, -1).map((n) => `*${n}*`).join(", ")} e *${names.at(-1)}*`;
  const msg = `🎂 Hoje é aniversário de ${list}! Parabéns da turma toda 🎉`;
  let ok = false;
  for (const g of generals(groups)) ok = (await poster.post(g, "birthday", msg, [key])) || ok;
  if (ok) {
    await db
      .from("birthday_greetings")
      .upsert(
        (members ?? []).filter((m) => todayIds.has(m.student_id) && !done.has(m.student_id)).map((m) => ({ student_id: m.student_id, year: p.y })),
        { onConflict: "student_id,year", ignoreDuplicates: true },
      );
  }
}
