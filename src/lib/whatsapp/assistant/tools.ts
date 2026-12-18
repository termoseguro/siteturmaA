import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { ToolSpec } from "@/lib/ai/llm";
import { getCambio } from "@/lib/fronteira/cambio";
import { formatARS, formatBRL, formatPYG, formatSourceStamp, formatUSD } from "@/lib/fronteira/format";
import { MENSALIDADES, MENSALIDADES_FONTE, semesterNumber } from "@/lib/fronteira/mensalidades";
import { formatMinutes, getPonteInfo } from "@/lib/fronteira/ponte";
import type { Database } from "@/types/database";
import { BOT_TIMEZONE } from "../config";
import { clip } from "../rules";

/**
 * Ferramentas da IA da turma. Cada uma consulta o portal e devolve um texto
 * pronto para o WhatsApp. Esse texto vai para a IA (que redige a resposta) e
 * também é a resposta de reserva quando o verificador recusa o que a IA
 * escreveu. Só sai daqui o que qualquer aluno aprovado já vê no portal:
 * nada de telefone, e-mail, nascimento, autor de pagamento ou cutucada.
 */

type Db = SupabaseClient<Database>;

export type AssistantCtx = {
  db: Db;
  semester: { id: string; code: string; label: string; starts_on: string; ends_on: string } | null;
  /** Aluno que perguntou (aprovado), se identificado. */
  studentId: string | null;
  /** Grupo prático usado no filtro (do aluno ou do subgrupo do WhatsApp). */
  practicalGroupId: string | null;
  practicalGroupName: string | null;
  /** Grupo geral sem aluno identificado: mostra tudo, com o nome do grupo prático. */
  allGroups: boolean;
  /** Conversa no privado (libera as ferramentas pessoais, como faltas). */
  isPrivate: boolean;
  now: Date;
};

export type ToolOutput = { text: string; empty?: boolean };

// ---------------------------------------------------------------------------
// Formatação
// ---------------------------------------------------------------------------

const WEEKDAY = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const partsFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: BOT_TIMEZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  weekday: "short",
});
const WD_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** Partes de data no fuso da turma. */
export function localParts(d: Date) {
  const p = Object.fromEntries(partsFmt.formatToParts(d).map((x) => [x.type, x.value]));
  return {
    y: Number(p.year),
    m: Number(p.month),
    d: Number(p.day),
    hh: p.hour,
    mm: p.minute,
    wd: WD_EN.indexOf(p.weekday),
  };
}

const pad = (n: number) => String(n).padStart(2, "0");

/** "segunda, 15/12 às 08:00" (ou sem hora, se o dia todo). */
export function fmtWhen(iso: string, allDay = false): string {
  const p = localParts(new Date(iso));
  const base = `${WEEKDAY[p.wd]}, ${pad(p.d)}/${pad(p.m)}`;
  return allDay ? base : `${base} às ${p.hh}:${p.mm}`;
}

/** "2027-03-01" → "01/03/2027". */
function fmtDateOnly(ymd: string): string {
  const [y, m, d] = ymd.split("-");
  return `${d}/${m}/${y}`;
}

function normalize(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}

const STOP = new Set(["de", "da", "do", "das", "dos", "a", "o", "as", "os", "e", "em", "no", "na", "para", "pra", "com", "um", "uma", "que", "qual", "quando", "como", "sobre", "prova", "aula"]);

/** Termos de busca úteis (sem acento, sem palavras vazias, 3+ letras). */
function terms(query: string | undefined | null): string[] {
  if (!query) return [];
  return normalize(query)
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w.length >= 3 && !STOP.has(w));
}

function matchScore(haystack: string, ts: string[]): number {
  const h = normalize(haystack);
  return ts.reduce((n, t) => n + (h.includes(t) ? 1 : 0), 0);
}

function portalUrl(ctx: AssistantCtx, path: string): string | null {
  const base = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/+$/, "");
  if (!base) return null;
  return ctx.semester ? `${base}/${ctx.semester.code}${path}` : base;
}

function withLink(lines: string[], ctx: AssistantCtx, path: string, label = "No portal"): string {
  const url = portalUrl(ctx, path);
  return [...lines, ...(url ? ["", `${label}: ${url}`] : [])].join("\n");
}

/** Como clip(), mas mantém as quebras de linha (listas de temas da prova). */
function clipLines(text: string, max: number): string {
  const t = text
    .split("\n")
    .map((l) => l.replace(/[ \t]+/g, " ").trim())
    .filter(Boolean)
    .join("\n");
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
}

const noSemester: ToolOutput = { text: "Não há semestre ativo no portal agora.", empty: true };

const EVENT_KIND_LABEL: Record<string, string> = {
  prova: "Prova",
  entrega: "Entrega",
  feriado: "Feriado",
  aula_extra: "Aula extra",
  outro: "Evento",
};

// ---------------------------------------------------------------------------
// Ferramentas
// ---------------------------------------------------------------------------

async function agenda(ctx: AssistantCtx, args: { tipo?: string; materia?: string; dias?: number }): Promise<ToolOutput> {
  if (!ctx.semester) return noSemester;
  const tipo = args.tipo && args.tipo in EVENT_KIND_LABEL ? args.tipo : "todos";
  const dias = Math.min(Math.max(Math.round(Number(args.dias) || 45), 1), 180);
  const until = new Date(ctx.now.getTime() + dias * 86_400_000).toISOString();

  let q = ctx.db
    .from("calendar_events")
    .select("title, kind, description, starts_at, all_day, location, practical_group_id, subjects(name), practical_groups(name)")
    .eq("semester_id", ctx.semester.id)
    .is("canceled_at", null)
    .gte("starts_at", new Date(ctx.now.getTime() - 6 * 3600_000).toISOString())
    .lte("starts_at", until)
    .order("starts_at")
    .limit(60);
  if (tipo !== "todos") q = q.eq("kind", tipo as Database["public"]["Enums"]["event_kind"]);
  if (!ctx.allGroups) {
    q = ctx.practicalGroupId
      ? q.or(`practical_group_id.is.null,practical_group_id.eq.${ctx.practicalGroupId}`)
      : q.is("practical_group_id", null);
  }
  const { data } = await q;
  let rows = data ?? [];
  const ts = terms(args.materia);
  const unfiltered = rows;
  if (ts.length) rows = rows.filter((e) => matchScore(`${e.title} ${e.subjects?.name ?? ""}`, ts) > 0);
  rows = rows.slice(0, 12);

  const what = tipo === "todos" ? "na agenda" : `de ${EVENT_KIND_LABEL[tipo].toLowerCase()}`;
  const scope = ctx.practicalGroupName ? ` (turma toda + ${ctx.practicalGroupName})` : "";
  const header = `*Agenda${scope}, próximos ${dias} dias${args.materia ? `, ${clip(args.materia, 40)}` : ""}*`;
  if (!rows.length) {
    const lines = [header, `Nada marcado ${what} no calendário do portal nesse período${ts.length ? " para isso" : ""}.`];
    const others = [...new Set(unfiltered.map((e) => e.subjects?.name).filter(Boolean))];
    if (ts.length && others.length) lines.push(`Há datas nesse período de: ${others.join(", ")}.`);
    return { text: withLink(lines, ctx, "/calendario"), empty: true };
  }
  const lines = rows.map((e) => {
    const extra = [e.subjects?.name, ctx.allGroups ? e.practical_groups?.name : null, e.location].filter(Boolean).join(", ");
    const desc = e.description ? `\n  ${clip(e.description, 160)}` : "";
    return `• ${EVENT_KIND_LABEL[e.kind] ?? "Evento"}: ${clip(e.title, 90)}, ${fmtWhen(e.starts_at, e.all_day)}${extra ? ` (${clip(extra, 80)})` : ""}${desc}`;
  });
  return { text: withLink([header, ...lines], ctx, "/calendario") };
}

const EXAM_KIND_NAME: Record<string, string> = {
  p1: "P1",
  p2: "P2",
  p3: "P3",
  pf: "Prova final",
  recuperatoria: "Recuperatória",
  extraordinaria: "Extraordinária",
};
const examLabel = (kind: string, label: string | null) =>
  kind === "outra" ? label || "Prova" : `${EXAM_KIND_NAME[kind] ?? "Prova"}${label ? ` · ${label}` : ""}`;

/** "p1", "P2", "prova final", "pf", "recuperatória"... → kind de exams. */
function examKindOf(v: string | undefined): string | null {
  const t = normalize(v ?? "").replace(/\s+/g, " ").trim();
  if (!t) return null;
  if (/\bp ?1\b|primeira/.test(t)) return "p1";
  if (/\bp ?2\b|segunda/.test(t)) return "p2";
  if (/\bp ?3\b|terceira/.test(t)) return "p3";
  if (/\bpf\b|final/.test(t)) return "pf";
  if (/recupera/.test(t)) return "recuperatoria";
  if (/extraordin/.test(t)) return "extraordinaria";
  return null;
}

type ExamView = {
  name: string;
  subject: string;
  kind: string | null;
  starts_at: string | null;
  all_day: boolean;
  location: string | null;
  group: string | null;
  content: string | null;
  files: number;
};

/**
 * Matéria das provas (tabela exams) + provas que só estão na agenda (sem matéria
 * publicada ainda). Só o que está publicado e é do grupo prático de quem pergunta.
 */
async function provas(ctx: AssistantCtx, args: { materia?: string; prova?: string }): Promise<ToolOutput> {
  if (!ctx.semester) return noSemester;
  const groupFilter = <T extends { or: (f: string) => T; is: (c: string, v: null) => T }>(q: T): T =>
    ctx.allGroups ? q : ctx.practicalGroupId ? q.or(`practical_group_id.is.null,practical_group_id.eq.${ctx.practicalGroupId}`) : q.is("practical_group_id", null);
  const since = new Date(ctx.now.getTime() - 6 * 3600_000).toISOString();
  const [{ data: examRows }, { data: eventRows }] = await Promise.all([
    groupFilter(
      ctx.db
        .from("exams")
        .select("id, kind, label, starts_at, ends_at, all_day, location, content_md, practical_group_id, calendar_event_id, subjects(name), practical_groups(name), exam_files(id)")
        .eq("semester_id", ctx.semester.id)
        .eq("status", "publicado"),
    ).limit(80),
    groupFilter(
      ctx.db
        .from("calendar_events")
        .select("id, title, starts_at, all_day, location, practical_group_id, subjects(name), practical_groups(name)")
        .eq("semester_id", ctx.semester.id)
        .eq("kind", "prova")
        .is("canceled_at", null)
        .gte("starts_at", since),
    ).limit(80),
  ]);
  const linked = new Set((examRows ?? []).map((e) => e.calendar_event_id).filter(Boolean));
  let rows: ExamView[] = [
    ...(examRows ?? []).map((e) => ({
      name: `${examLabel(e.kind, e.label)} · ${e.subjects?.name ?? "Matéria"}`,
      subject: e.subjects?.name ?? "",
      kind: e.kind,
      starts_at: e.starts_at,
      all_day: e.all_day,
      location: e.location,
      group: e.practical_groups?.name ?? null,
      content: e.content_md,
      files: e.exam_files?.length ?? 0,
    })),
    ...(eventRows ?? [])
      .filter((ev) => !linked.has(ev.id))
      .map((ev) => ({
        name: ev.title,
        subject: ev.subjects?.name ?? "",
        kind: examKindOf(ev.title),
        starts_at: ev.starts_at,
        all_day: ev.all_day,
        location: ev.location,
        group: ev.practical_groups?.name ?? null,
        content: null,
        files: 0,
      })),
  ];
  rows.sort((a, b) => (a.starts_at ?? "9999").localeCompare(b.starts_at ?? "9999"));

  const kind = examKindOf(args.prova);
  const ts = terms(args.materia);
  const all = rows;
  if (kind) rows = rows.filter((e) => e.kind === kind);
  if (ts.length) rows = rows.filter((e) => matchScore(`${e.subject} ${e.name}`, ts) > 0);
  // Sem filtro: só as que ainda vão acontecer (ou sem data), para não listar o semestre todo.
  if (!ts.length && !kind) rows = rows.filter((e) => !e.starts_at || e.starts_at >= since);
  const detailed = rows.length <= 3;
  rows = rows.slice(0, 10);

  const filtro = [kind ? EXAM_KIND_NAME[kind] : null, args.materia ? clip(args.materia, 40) : null].filter(Boolean).join(", ");
  const header = `*Provas${filtro ? ` (${filtro})` : ""}*`;
  if (!rows.length) {
    const subjects = [...new Set(all.map((e) => e.subject).filter(Boolean))];
    const lines = [header, filtro ? "Não achei essa prova no portal." : "Nenhuma prova publicada no portal ainda."];
    if (filtro && subjects.length) lines.push(`Há provas cadastradas de: ${subjects.join(", ")}.`);
    return { text: withLink(lines, ctx, "/provas"), empty: true };
  }
  const blocks = rows.map((e) => {
    const when = e.starts_at ? fmtWhen(e.starts_at, e.all_day) : "data ainda não divulgada";
    const extra = [e.group, e.location ?? (e.starts_at ? "local ainda não informado" : null)].filter(Boolean).join(", ");
    const lines = [`• *${clip(e.name, 90)}*: ${when}${extra ? ` (${clip(extra, 80)})` : ""}`];
    const content = (e.content ?? "").replace(/\*\*([^*]+)\*\*/g, "*$1*").trim();
    if (content) lines.push(detailed ? `  O que cai:\n${clipLines(content, 900)}` : `  O que cai: ${clip(content.replace(/\s*\n\s*-?\s*/g, "; "), 160)}`);
    else lines.push("  O que cai: a matéria ainda não foi publicada.");
    if (e.files) lines.push(`  ${e.files === 1 ? "1 anexo" : `${e.files} anexos`} no portal.`);
    return lines.join("\n");
  });
  return { text: withLink([header, ...blocks], ctx, "/provas") };
}

const DIA_INDEX: Record<string, number> = { domingo: 0, segunda: 1, terca: 2, quarta: 3, quinta: 4, sexta: 5, sabado: 6 };

async function horario(ctx: AssistantCtx, args: { dia?: string }): Promise<ToolOutput> {
  if (!ctx.semester) return noSemester;
  const today = localParts(ctx.now);
  const dia = normalize(args.dia ?? "hoje");
  let days: number[];
  let label: string;
  if (dia === "semana") {
    days = [1, 2, 3, 4, 5, 6, 0];
    label = "da semana";
  } else if (dia === "amanha") {
    days = [(today.wd + 1) % 7];
    label = `de amanhã (${WEEKDAY[days[0]]})`;
  } else if (dia in DIA_INDEX) {
    days = [DIA_INDEX[dia]];
    label = `de ${WEEKDAY[days[0]]}`;
  } else {
    days = [today.wd];
    label = `de hoje (${WEEKDAY[today.wd]})`;
  }

  const { data } = await ctx.db
    .from("class_schedule")
    .select("weekday, starts_at, ends_at, room, notes, practical_group_id, subjects!inner(name, semester_id), practical_groups(name)")
    .eq("subjects.semester_id", ctx.semester.id)
    .in("weekday", days)
    .order("weekday")
    .order("starts_at");
  let rows = data ?? [];
  if (!ctx.allGroups) {
    rows = rows.filter((r) => r.practical_group_id === null || r.practical_group_id === ctx.practicalGroupId);
  }
  const order = (wd: number) => (wd === 0 ? 7 : wd);
  rows.sort((a, b) => order(a.weekday) - order(b.weekday) || a.starts_at.localeCompare(b.starts_at));

  const scope = ctx.practicalGroupName ? ` (${ctx.practicalGroupName})` : "";
  const header = `*Aulas ${label}${scope}*`;
  const ymd = `${today.y}-${pad(today.m)}-${pad(today.d)}`;
  const period =
    ymd < ctx.semester.starts_on || ymd > ctx.semester.ends_on
      ? `Atenção: o semestre ${ctx.semester.label} vai de ${fmtDateOnly(ctx.semester.starts_on)} a ${fmtDateOnly(ctx.semester.ends_on)}.`
      : null;
  if (!rows.length) {
    const none = dia === "semana" ? "Nenhuma aula cadastrada na grade do portal." : "Nenhuma aula cadastrada nesse dia.";
    return { text: withLink([header, none, ...(period ? [period] : [])], ctx, "/horarios"), empty: true };
  }
  const lines: string[] = [];
  let lastDay = -1;
  for (const r of rows) {
    if (days.length > 1 && r.weekday !== lastDay) {
      lines.push(`_${WEEKDAY[r.weekday]}_`);
      lastDay = r.weekday;
    }
    const extra = [r.room ? `sala ${r.room}` : null, ctx.allGroups ? r.practical_groups?.name : null, r.notes ? clip(r.notes, 60) : null]
      .filter(Boolean)
      .join(", ");
    lines.push(`• ${r.starts_at.slice(0, 5)} às ${r.ends_at.slice(0, 5)}: ${r.subjects.name}${extra ? ` (${extra})` : ""}`);
  }
  return { text: withLink([header, ...lines, ...(period ? ["", period] : [])], ctx, "/horarios") };
}

async function avisos(ctx: AssistantCtx, args: { busca?: string }): Promise<ToolOutput> {
  if (!ctx.semester) return noSemester;
  const { data } = await ctx.db
    .from("announcements")
    .select("id, title, body_md, audience, is_official, is_urgent, published_at, subjects(name), announcement_groups(practical_group_id)")
    .eq("semester_id", ctx.semester.id)
    .eq("status", "published")
    .order("published_at", { ascending: false })
    .limit(40);
  let rows = (data ?? []).filter(
    (a) =>
      a.audience === "all" ||
      ctx.allGroups ||
      (ctx.practicalGroupId !== null && a.announcement_groups.some((g) => g.practical_group_id === ctx.practicalGroupId)),
  );
  const ts = terms(args.busca);
  if (ts.length) {
    rows = rows
      .map((a) => ({ a, s: matchScore(`${a.title} ${a.title} ${a.body_md} ${a.subjects?.name ?? ""}`, ts) }))
      .filter((x) => x.s > 0)
      .sort((x, y) => y.s - x.s)
      .map((x) => x.a);
  }
  rows = rows.slice(0, 4);
  if (!rows.length) {
    return {
      text: withLink([ts.length ? "Nenhum aviso publicado no portal fala disso." : "Nenhum aviso publicado neste semestre."], ctx, "/avisos"),
      empty: true,
    };
  }
  const lines = rows.map((a) => {
    const tags = [a.is_urgent ? "urgente" : null, a.is_official ? "oficial" : null, a.subjects?.name ? `recado de ${a.subjects.name}` : null]
      .filter(Boolean)
      .join(", ");
    const when = a.published_at ? fmtWhen(a.published_at, true) : "";
    return `• *${clip(a.title, 100)}*${tags ? ` _(${tags})_` : ""}, publicado ${when}\n  ${clip(a.body_md.replace(/[#>*_`]/g, ""), 500)}`;
  });
  return { text: withLink(["*Avisos da turma*", ...lines], ctx, "/avisos", "Todos os avisos") };
}

async function valores(ctx: AssistantCtx): Promise<ToolOutput> {
  const n = ctx.semester ? semesterNumber(ctx.semester.code) : null;
  const lines = [`*${MENSALIDADES_FONTE.titulo}* (${MENSALIDADES_FONTE.publico}, tabela publicada em ${MENSALIDADES_FONTE.publicadaEm})`];
  const row = n ? MENSALIDADES.find((m) => m.semestre === n) : null;
  if (row) {
    lines.push(
      `• Semestre atual (${n}º): ${formatPYG(row.valor)}${row.comDesconto ? `, com desconto ${formatPYG(row.comDesconto)}` : ""}`,
    );
    const next = MENSALIDADES.find((m) => m.semestre === (n ?? 0) + 1);
    if (next) lines.push(`• Próximo semestre (${next.semestre}º): ${formatPYG(next.valor)}${next.comDesconto ? `, com desconto ${formatPYG(next.comDesconto)}` : ""}`);
  }
  const { data: fees } = await ctx.db.from("fee_presets").select("label, amount, currency, note").order("sort_order").limit(12);
  const fmt = (amount: number, cur: string) => (cur === "BRL" ? formatBRL(amount) : cur === "USD" ? formatUSD(amount) : formatPYG(amount));
  const feeLines = (fees ?? []).map((f) => `• ${f.label}: ${fmt(Number(f.amount), f.currency)}${f.note ? ` _(${clip(f.note, 80)})_` : ""}`);
  if (feeLines.length) lines.push("", "*Valores cadastrados pela representação*", ...feeLines);
  lines.push("", "Os valores em real mudam com o câmbio do dia.");
  return { text: withLink(lines, ctx, "/mensalidades", "Tabela completa e conversão") };
}

async function cambio(ctx: AssistantCtx): Promise<ToolOutput> {
  const c = await getCambio();
  const lines = ["*Câmbio do dia na fronteira*"];
  if (c.fronteira) {
    const f = c.fronteira;
    lines.push(`• Dólar: ${formatBRL(f.usd.brl.value)} | ${formatPYG(f.usd.pyg.value)}${f.usd.ars ? ` | ${formatARS(f.usd.ars.value)}` : ""}`);
    const stamp = formatSourceStamp(f.updatedAt);
    lines.push(`  _${f.source}${stamp ? `, atualizado ${stamp}` : ""}_`);
  }
  if (c.bras && (c.bras.transferencia || c.bras.retirada)) {
    const parts = [
      c.bras.transferencia ? `transferência ${formatPYG(c.bras.transferencia)}` : null,
      c.bras.retirada ? `retirada ${formatPYG(c.bras.retirada)}` : null,
    ].filter(Boolean);
    lines.push(`• Real → guarani (Brás Câmbio, por R$ 1): ${parts.join(", ")}${c.bras.updatedAt ? ` _(${c.bras.updatedAt})_` : ""}`);
  }
  if (lines.length === 1) return { text: withLink(["Não consegui ler a cotação agora. Tente de novo daqui a pouco."], ctx, "/cambio"), empty: true };
  return { text: withLink(lines, ctx, "/cambio", "Conversor no portal") };
}

async function ponte(ctx: AssistantCtx): Promise<ToolOutput> {
  const info = await getPonteInfo();
  const t = info.travessia;
  const lines = ["*Ponte da Amizade agora*"];
  if (t && (t.ida !== null || t.volta !== null)) {
    if (t.ida !== null) lines.push(`• Brasil → Paraguai: cerca de ${formatMinutes(t.ida)}`);
    if (t.volta !== null) lines.push(`• Paraguai → Brasil: cerca de ${formatMinutes(t.volta)}`);
    lines.push(`_Tempo estimado (Compras Paraguai), lido às ${fmtWhen(info.checkedAt).split(" às ")[1] ?? ""}_`);
  } else {
    lines.push("Não consegui ler o tempo de travessia agora. Confira na câmera.");
  }
  return { text: withLink(lines, ctx, "/ponte", "Câmera ao vivo") };
}

async function reunioes(ctx: AssistantCtx): Promise<ToolOutput> {
  if (!ctx.semester) return noSemester;
  const { data } = await ctx.db
    .from("meetings")
    .select("title, kind, location, starts_at, status, meeting_agenda_items(title, status, sort_order)")
    .eq("semester_id", ctx.semester.id)
    .eq("status", "agendada")
    .gte("starts_at", new Date(ctx.now.getTime() - 3 * 3600_000).toISOString())
    .order("starts_at")
    .limit(3);
  const rows = data ?? [];
  if (!rows.length) return { text: withLink(["Nenhuma reunião marcada no portal."], ctx, "/reunioes"), empty: true };
  const lines = rows.map((m) => {
    const items = m.meeting_agenda_items
      .filter((i) => i.status === "pauta")
      .sort((a, b) => a.sort_order - b.sort_order)
      .slice(0, 6)
      .map((i) => `   - ${clip(i.title, 80)}`);
    return [`• *${clip(m.title, 90)}*, ${fmtWhen(m.starts_at)}${m.location ? ` (${clip(m.location, 60)})` : ""}`, ...(items.length ? ["  Pauta:", ...items] : [])].join("\n");
  });
  return { text: withLink(["*Próximas reuniões*", ...lines], ctx, "/reunioes", "Pauta e sugestões") };
}

async function vaquinhas(ctx: AssistantCtx): Promise<ToolOutput> {
  if (!ctx.semester) return noSemester;
  const { data } = await ctx.db
    .from("funds")
    .select("title, amount_per_person, currency, deadline")
    .eq("semester_id", ctx.semester.id)
    .eq("status", "open")
    .order("created_at", { ascending: false })
    .limit(6);
  const rows = data ?? [];
  if (!rows.length) return { text: withLink(["Nenhuma vaquinha aberta agora."], ctx, "/vaquinhas"), empty: true };
  const fmt = (n: number, cur: string) => (cur === "BRL" ? formatBRL(n) : cur === "USD" ? formatUSD(n) : formatPYG(n));
  const lines = rows.map(
    (f) =>
      `• *${clip(f.title, 90)}*: ${f.amount_per_person ? `${fmt(Number(f.amount_per_person), f.currency)} por pessoa` : "valor livre"}${f.deadline ? `, até ${fmtWhen(f.deadline, true)}` : ""}`,
  );
  return { text: withLink(["*Vaquinhas abertas*", ...lines, "", "O pagamento é por Pix, direto para quem organiza."], ctx, "/vaquinhas", "Pix e detalhes") };
}

async function compras(ctx: AssistantCtx): Promise<ToolOutput> {
  if (!ctx.semester) return noSemester;
  const { data } = await ctx.db
    .from("board_posts")
    .select("title, unit_price, deadline")
    .eq("semester_id", ctx.semester.id)
    .eq("kind", "compra_coletiva")
    .eq("status", "open")
    .or(`deadline.is.null,deadline.gt.${ctx.now.toISOString()}`)
    .order("created_at", { ascending: false })
    .limit(6);
  const rows = data ?? [];
  if (!rows.length) return { text: withLink(["Nenhuma compra em grupo aberta agora."], ctx, "/compras"), empty: true };
  const lines = rows.map(
    (p) =>
      `• *${clip(p.title, 90)}*${p.unit_price !== null ? `: ${formatBRL(Number(p.unit_price))} cada` : ""}${p.deadline ? `, até ${fmtWhen(p.deadline, true)}` : ""}`,
  );
  return { text: withLink(["*Compras em grupo abertas*", ...lines], ctx, "/compras", "Entre no lote pelo portal") };
}

async function links(ctx: AssistantCtx, args: { busca?: string }): Promise<ToolOutput> {
  let q = ctx.db.from("quick_links").select("title, url, body_md, category").eq("is_published", true).order("category").order("sort_order").limit(60);
  q = ctx.semester ? q.or(`semester_id.is.null,semester_id.eq.${ctx.semester.id}`) : q.is("semester_id", null);
  const { data } = await q;
  let rows = data ?? [];
  const ts = terms(args.busca);
  if (ts.length) {
    rows = rows
      .map((l) => ({ l, s: matchScore(`${l.title} ${l.category} ${l.body_md ?? ""}`, ts) }))
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s)
      .map((x) => x.l);
  }
  rows = rows.slice(0, 6);
  if (!rows.length) return { text: withLink([ts.length ? "Não há link nem passo a passo sobre isso no portal." : "Ainda não há links cadastrados."], ctx, "/utilidades"), empty: true };
  const lines = rows.map((l) => {
    const how = l.body_md ? `\n  ${clip(l.body_md.replace(/[#>*_`]/g, ""), 300)}` : "";
    return `• *${clip(l.title, 70)}*${l.url ? `: ${l.url}` : ""}${how}`;
  });
  return { text: withLink(["*Links e passo a passo*", ...lines], ctx, "/utilidades", "Tudo no portal") };
}

async function baseConhecimento(ctx: AssistantCtx, args: { busca?: string }): Promise<ToolOutput> {
  const busca = (args.busca ?? "").trim();
  if (!busca) return { text: "Nada encontrado nas perguntas frequentes.", empty: true };
  const { data, error } = await ctx.db.rpc("search_kb_any", { p_query: busca.slice(0, 200), p_limit: 4 });
  if (error) console.warn("[ia] search_kb_any:", error.message);
  const rows = data ?? [];
  if (!rows.length) return { text: "Nada encontrado nas perguntas frequentes da turma.", empty: true };
  const lines = rows.map((r) => `• *${clip(r.title, 100)}*\n  ${clip(r.content, 600)}${r.url ? `\n  ${r.url}` : ""}`);
  return { text: ["*Perguntas frequentes da turma*", ...lines].join("\n") };
}

/** Quem é a representação da turma (só nomes; contato nunca). */
async function representacao(ctx: AssistantCtx): Promise<ToolOutput> {
  const { data } = await ctx.db
    .from("profiles")
    .select("full_name, display_name, role")
    .in("role", ["delegate", "admin"])
    .eq("status", "approved")
    .order("full_name")
    .limit(6);
  const rows = data ?? [];
  if (!rows.length) return { text: "A representação ainda não está cadastrada no portal.", empty: true };
  const lines = rows.map((r) => `• ${clip(r.display_name || r.full_name, 60)}`);
  return {
    text: withLink(
      ["*Representação da turma (delegados)*", ...lines, "", "Para falar com eles por aqui, mande *3* no privado do bot."],
      ctx,
      "/contato",
      "Contato",
    ),
  };
}

async function minhasFaltas(ctx: AssistantCtx): Promise<ToolOutput> {
  if (!ctx.isPrivate || !ctx.studentId) return { text: "Faltas só no privado. Me chame lá.", empty: true };
  if (!ctx.semester) return noSemester;
  const [{ data: subjects }, { data: absences }] = await Promise.all([
    ctx.db.from("subjects").select("id, name, max_absences").eq("semester_id", ctx.semester.id).order("name"),
    ctx.db.from("absences").select("subject_id, quantity").eq("student_id", ctx.studentId),
  ]);
  const used = new Map<string, number>();
  for (const a of absences ?? []) used.set(a.subject_id, (used.get(a.subject_id) ?? 0) + a.quantity);
  const rows = (subjects ?? []).filter((s) => used.has(s.id));
  if (!rows.length) return { text: withLink(["Você não lançou nenhuma falta neste semestre no contador do portal."], ctx, "/faltas"), empty: true };
  const lines = rows.map((s) => {
    const u = used.get(s.id) ?? 0;
    if (s.max_absences === null) return `• ${s.name}: ${u} faltas`;
    const left = s.max_absences - u;
    return `• ${s.name}: ${u} de ${s.max_absences} faltas (${left >= 0 ? `sobram ${left}` : `passou ${-left}`})`;
  });
  return { text: withLink(["*Suas faltas (o que você lançou no portal)*", ...lines], ctx, "/faltas", "Contador de faltas") };
}

// ---------------------------------------------------------------------------
// Registro para a IA
// ---------------------------------------------------------------------------

type ToolDef = {
  spec: ToolSpec;
  run: (ctx: AssistantCtx, args: Record<string, unknown>) => Promise<ToolOutput>;
  privateOnly?: boolean;
};

const str = (v: unknown) => (typeof v === "string" ? v : undefined);

function def(
  name: string,
  description: string,
  properties: Record<string, unknown>,
  run: ToolDef["run"],
  privateOnly = false,
): ToolDef {
  return {
    spec: { type: "function", function: { name, description, parameters: { type: "object", properties, required: [] } } },
    run,
    privateOnly,
  };
}

export const TOOLS: Record<string, ToolDef> = {
  agenda: def(
    "agenda",
    "Provas, entregas de trabalho, feriados, aulas extras e eventos do calendário da turma (já filtrado pelo grupo prático de quem pergunta).",
    {
      tipo: { type: "string", enum: ["prova", "entrega", "feriado", "aula_extra", "outro", "todos"] },
      materia: { type: "string", description: "Nome (ou parte) da matéria ou do evento, se a pessoa citou." },
      dias: { type: "integer", description: "Quantos dias para frente olhar (padrão 45, máximo 180)." },
    },
    (ctx, a) => agenda(ctx, { tipo: str(a.tipo), materia: str(a.materia), dias: Number(a.dias) || undefined }),
  ),
  provas: def(
    "provas",
    "Provas da turma: data, local e o que cai em cada prova (P1, P2, P3, prova final, recuperatória), inclusive as que ainda não têm data ou matéria publicada. Use para qualquer pergunta sobre provas.",
    {
      materia: { type: "string", description: "Nome (ou parte) da matéria, se a pessoa citou." },
      prova: { type: "string", description: "Qual prova, se citou: P1, P2, P3, PF/final, recuperatória." },
    },
    (ctx, a) => provas(ctx, { materia: str(a.materia), prova: str(a.prova) }),
  ),
  horario: def(
    "horario",
    "Grade de aulas: matérias, horários e salas de um dia ou da semana.",
    { dia: { type: "string", enum: ["hoje", "amanha", "semana", "segunda", "terca", "quarta", "quinta", "sexta", "sabado", "domingo"] } },
    (ctx, a) => horario(ctx, { dia: str(a.dia) }),
  ),
  avisos: def(
    "avisos",
    "Avisos e recados publicados pela representação e pelos professores.",
    { busca: { type: "string", description: "Palavras-chave do assunto (opcional; vazio = últimos avisos)." } },
    (ctx, a) => avisos(ctx, { busca: str(a.busca) }),
  ),
  valores: def("valores", "Mensalidade da faculdade (tabela oficial) e outros valores cadastrados (recuperação, prova final etc.).", {}, (ctx) => valores(ctx)),
  cambio: def("cambio", "Cotação do dia na fronteira: dólar em real/guarani/peso e real em guarani.", {}, (ctx) => cambio(ctx)),
  ponte: def("ponte", "Câmera ao vivo da Ponte da Amizade.", {}, (ctx) => ponte(ctx)),
  reunioes: def("reunioes", "Próximas reuniões/assembleias da turma e a pauta.", {}, (ctx) => reunioes(ctx)),
  vaquinhas: def("vaquinhas", "Vaquinhas abertas (valor por pessoa e prazo).", {}, (ctx) => vaquinhas(ctx)),
  compras: def("compras", "Compras em grupo abertas (lotes de jaleco, livros etc.).", {}, (ctx) => compras(ctx)),
  links: def(
    "links",
    "Links úteis e passo a passo: secretaria, atestado, financeiro, mapa de salas.",
    { busca: { type: "string", description: "Assunto (opcional)." } },
    (ctx, a) => links(ctx, { busca: str(a.busca) }),
  ),
  perguntas_frequentes: def(
    "perguntas_frequentes",
    "Perguntas frequentes e respostas que a representação cadastrou (regras da faculdade, procedimentos, dúvidas comuns).",
    { busca: { type: "string", description: "A dúvida em poucas palavras." } },
    (ctx, a) => baseConhecimento(ctx, { busca: str(a.busca) }),
  ),
  representacao: def(
    "representacao",
    "Quem são os delegados / a representação da turma (só os nomes) e como falar com eles.",
    {},
    (ctx) => representacao(ctx),
  ),
  minhas_faltas: def("minhas_faltas", "Faltas que o próprio aluno lançou no contador do portal (só no privado).", {}, (ctx) => minhasFaltas(ctx), true),
};

/** Ferramentas liberadas para esta conversa (as pessoais só no privado). */
export function toolsFor(ctx: AssistantCtx): ToolSpec[] {
  return Object.values(TOOLS)
    .filter((t) => !t.privateOnly || (ctx.isPrivate && ctx.studentId))
    .map((t) => t.spec);
}

export async function runTool(ctx: AssistantCtx, name: string, args: Record<string, unknown>): Promise<ToolOutput> {
  const tool = TOOLS[name];
  if (!tool || (tool.privateOnly && !(ctx.isPrivate && ctx.studentId))) {
    return { text: `Ferramenta "${name}" não existe aqui.`, empty: true };
  }
  try {
    return await tool.run(ctx, args);
  } catch (e) {
    console.error(`[ia] ferramenta ${name} falhou:`, e instanceof Error ? e.message : e);
    return { text: "Não consegui consultar o portal agora.", empty: true };
  }
}

/** Monta o contexto de uma conversa (carrega o semestre). */
export async function buildContext(
  db: Db,
  c: Omit<AssistantCtx, "db" | "semester" | "now"> & { semesterId: string | null },
): Promise<AssistantCtx> {
  const { semesterId, ...rest } = c;
  let semester: AssistantCtx["semester"] = null;
  if (semesterId) {
    const { data } = await db.from("semesters").select("id, code, label, starts_on, ends_on").eq("id", semesterId).maybeSingle();
    semester = data;
  }
  return { db, semester, now: new Date(), ...rest };
}
