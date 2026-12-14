import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { queueAnnouncementWhatsApp } from "@/lib/announcements/fanout";
import { audit } from "@/lib/audit";
import { examName } from "@/lib/exams";
import { queueExamWhatsApp } from "@/lib/exams/fanout";
import { aiConfigured, chat, LlmUnavailableError, type ToolSpec } from "@/lib/ai/llm";
import { stripPersonalData } from "@/lib/ai/sanitize";
import type { Database } from "@/types/database";
import { BOT_TIMEZONE } from "../config";
import { clip } from "../rules";
import { fmtWhen, localParts } from "./tools";

/**
 * Publicar pelo privado do bot (decisão do Rafael, 2026-12-14): a representação
 * escreve "aviso: ..." ou "prova de X dia 20/12 às 8h, matéria: ...", o bot
 * monta uma PRÉVIA e só publica depois do "OK".
 *
 * - Aviso → announcements (publicado) + fila do WhatsApp para o(s) grupo(s).
 * - Prova de uma matéria (P1, P2, PF...) → exams ("Matéria das provas"). O banco
 *   põe na agenda sozinho e o grupo recebe a matéria na hora. Se a prova já
 *   existe, atualiza só o que veio (ex.: só a matéria, mantendo a data).
 * - Entrega/feriado/aula extra/evento → calendar_events. O disparo
 *   "Agenda atualizada" avisa o grupo sozinho (10 min depois, dá para corrigir).
 * A IA só organiza o texto em campos; nada é publicado sem a pessoa conferir.
 */

type Db = SupabaseClient<Database>;

export type Draft = {
  tipo: "aviso" | "evento" | "prova";
  titulo: string;
  texto: string;
  urgente: boolean;
  /** Nomes dos grupos práticos; vazio = turma toda. */
  grupos: string[];
  evento?: {
    kind: "prova" | "entrega" | "feriado" | "aula_extra" | "outro";
    data: string; // YYYY-MM-DD
    hora: string | null; // HH:MM
    local: string | null;
    materia: string | null; // nome da matéria (subjects.name)
    conteudo: string | null; // matéria da prova
  };
  prova?: {
    materia: string; // subjects.name exato
    kind: ExamKindDraft;
    rotulo: string | null; // "prática", "OSCE"...
    data: string | null; // YYYY-MM-DD
    hora: string | null; // HH:MM
    horaFim: string | null;
    local: string | null;
    conteudo: string | null; // o que cai (markdown simples)
  };
};

const EXAM_KINDS = ["p1", "p2", "p3", "pf", "recuperatoria", "extraordinaria", "outra"] as const;
type ExamKindDraft = (typeof EXAM_KINDS)[number];

type Lists = { semester: { id: string; code: string; label: string }; groups: { id: string; name: string }[]; subjects: { id: string; name: string }[] };

async function loadLists(db: Db): Promise<Lists | null> {
  const { data: semester } = await db.from("semesters").select("id, code, label").eq("is_active", true).maybeSingle();
  if (!semester) return null;
  const [{ data: groups }, { data: subjects }] = await Promise.all([
    db.from("practical_groups").select("id, name").eq("semester_id", semester.id).order("sort_order"),
    db.from("subjects").select("id, name").eq("semester_id", semester.id).order("name"),
  ]);
  return { semester, groups: groups ?? [], subjects: subjects ?? [] };
}

const pad = (n: number) => String(n).padStart(2, "0");

/** Meia-noite/hora local ("2026-12-20", "08:00") → ISO UTC, pelo fuso da turma. */
export function localToIso(ymd: string, hm: string | null): string {
  const [y, m, d] = ymd.split("-").map(Number);
  const [hh, mi] = (hm ?? "00:00").split(":").map(Number);
  const guess = Date.UTC(y, m - 1, d, hh, mi);
  // Diferença entre o relógio local e UTC naquele instante (ex.: -3 h).
  const p = localParts(new Date(guess));
  const asUtc = Date.UTC(p.y, p.m - 1, p.d, Number(p.hh), Number(p.mm));
  return new Date(guess - (asUtc - guess)).toISOString();
}

const DRAFT_TOOL: ToolSpec = {
  type: "function",
  function: {
    name: "rascunho",
    description: "Organiza a publicação em campos.",
    parameters: {
      type: "object",
      properties: {
        tipo: {
          type: "string",
          enum: ["aviso", "prova", "evento", "pergunta"],
          description:
            "prova = prova de uma matéria (P1, P2, P3, prova final, recuperatória...): data e/ou o que cai; pode vir sem data. evento = outra coisa com data (entrega, feriado, aula extra, evento). aviso = comunicado sem data própria. pergunta = a pessoa está perguntando, não publicando.",
        },
        titulo: { type: "string", description: "Título curto (até 80 letras). Ex.: 'P1 de Anatomia'." },
        texto: { type: "string", description: "Texto do aviso, fiel ao que a pessoa escreveu, corrigindo só digitação. Para evento, pode ser vazio." },
        urgente: { type: "boolean" },
        grupos: { type: "array", items: { type: "string" }, description: "Grupos práticos citados (nomes exatos da lista). Vazio = turma toda." },
        kind: { type: "string", enum: ["prova", "entrega", "feriado", "aula_extra", "outro"] },
        data: { type: "string", description: "Data do evento AAAA-MM-DD (resolva 'amanhã', 'segunda' etc. pela data de hoje)." },
        hora: { type: "string", description: "HH:MM em 24 h, ou vazio se o dia todo." },
        local: { type: "string" },
        materia: { type: "string", description: "Nome exato da matéria da lista, ou vazio." },
        conteudo: {
          type: "string",
          description: "O que cai na prova, copiado fiel ao que a pessoa escreveu (sem resumir nem acrescentar). Se for uma lista, um tema por linha começando com '- '.",
        },
        prova: { type: "string", enum: [...EXAM_KINDS], description: "Qual prova (tipo prova). 'outra' só para provas com nome próprio (ex.: OSCE)." },
        rotulo: { type: "string", description: "Complemento da prova, se citado: 'prática', 'teórica', ou o nome quando prova = outra. Senão vazio." },
        hora_fim: { type: "string", description: "Hora de término HH:MM, se citada." },
      },
      required: ["tipo", "titulo"],
    },
  },
};

export type DraftResult = { ok: true; draft: Draft } | { ok: false; reason: "pergunta" | "sem_semestre" | "sem_data" | "erro"; message?: string };

/** Texto livre → rascunho. Sem IA: vira um aviso simples (primeira linha = título). */
export async function makeDraft(db: Db, text: string, now = new Date()): Promise<DraftResult> {
  const lists = await loadLists(db);
  if (!lists) return { ok: false, reason: "sem_semestre" };
  const clean = text.replace(/^\s*(aviso|avisa|avisar|publica|publicar)\s*[:,-]?\s*/i, "").trim();

  if (!aiConfigured()) {
    const [first, ...rest] = clean.split("\n");
    return { ok: true, draft: { tipo: "aviso", titulo: clip(first, 80), texto: rest.join("\n").trim() || first, urgente: false, grupos: [] } };
  }

  const p = localParts(now);
  const today = `${p.y}-${pad(p.m)}-${pad(p.d)}`;
  const system = `Você organiza publicações da representação da turma de Medicina (portal + WhatsApp). Não invente nada: use só o que a pessoa escreveu.
Hoje: ${fmtWhen(now.toISOString())}, ${today} (fuso ${BOT_TIMEZONE}).
Grupos práticos: ${lists.groups.map((g) => g.name).join(", ") || "nenhum cadastrado"}.
Matérias: ${lists.subjects.map((s) => s.name).join(", ") || "nenhuma cadastrada"}.
Chame a ferramenta "rascunho".`;

  try {
    const res = await chat(
      [
        { role: "system", content: system },
        // Texto da própria representação; mesmo assim, sem telefone/e-mail/nascimento.
        { role: "user", content: stripPersonalData(clean).slice(0, 2500) },
      ],
      [DRAFT_TOOL],
      { deadline: Date.now() + 18_000 },
    );
    const call = res.message.tool_calls?.find((c) => c.function.name === "rascunho");
    if (!call) return { ok: false, reason: "erro" };
    const a = JSON.parse(call.function.arguments || "{}") as Record<string, unknown>;
    const s = (v: unknown) => (typeof v === "string" ? v.trim() : "");
    if (a.tipo === "pergunta") return { ok: false, reason: "pergunta" };

    const grupos = (Array.isArray(a.grupos) ? a.grupos : [])
      .map((g) => lists.groups.find((x) => x.name.toLowerCase() === String(g).toLowerCase())?.name)
      .filter((g): g is string => Boolean(g));
    const titulo = clip(s(a.titulo) || clean.split("\n")[0], 80);

    const materiaMatch = lists.subjects.find((x) => x.name.toLowerCase() === s(a.materia).toLowerCase())?.name ?? null;
    const hm = (v: unknown) => (/^\d{2}:\d{2}$/.test(s(v)) ? s(v) : null);
    const ymd = (v: unknown) => (/^\d{4}-\d{2}-\d{2}$/.test(s(v)) && !Number.isNaN(Date.parse(s(v))) ? s(v) : null);

    // Prova de uma matéria conhecida vai para a Matéria das provas (mesmo se a IA chamou de "evento").
    if (a.tipo === "prova" || (a.tipo === "evento" && a.kind === "prova" && materiaMatch)) {
      if (!materiaMatch) {
        return {
          ok: false,
          reason: "erro",
          message: `Não reconheci a matéria. Mande de novo com o nome dela como está no portal: ${lists.subjects.map((x) => x.name).join(", ") || "nenhuma cadastrada"}.`,
        };
      }
      const kind = EXAM_KINDS.find((k) => k === a.prova) ?? null;
      const rotulo = clip(s(a.rotulo), 60) || null;
      if (!kind || (kind === "outra" && !rotulo)) {
        return { ok: false, reason: "erro", message: "Qual prova é? Mande de novo dizendo P1, P2, P3, prova final ou recuperatória." };
      }
      const data = ymd(a.data);
      const conteudo = s(a.conteudo) || null;
      if (!data && !conteudo) {
        return { ok: false, reason: "sem_data", message: "Faltou a data ou o que cai. Mande de novo com pelo menos um dos dois." };
      }
      const hora = data ? hm(a.hora) : null;
      return {
        ok: true,
        draft: {
          tipo: "prova",
          titulo: `${examName(kind, rotulo)} · ${materiaMatch}`,
          texto: "",
          urgente: false,
          grupos,
          prova: {
            materia: materiaMatch,
            kind,
            rotulo: rotulo && rotulo.length >= 2 ? rotulo : null,
            data,
            hora,
            horaFim: hora ? hm(a.hora_fim) : null,
            local: clip(s(a.local), 120) || null,
            conteudo: conteudo ? conteudo.slice(0, 8000) : null,
          },
        },
      };
    }

    if (a.tipo === "evento") {
      const data = s(a.data);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(data) || Number.isNaN(Date.parse(data))) {
        return { ok: false, reason: "sem_data", message: "Faltou a data. Mande de novo com o dia (ex.: 20/12)." };
      }
      const hora = /^\d{2}:\d{2}$/.test(s(a.hora)) ? s(a.hora) : null;
      const kinds = ["prova", "entrega", "feriado", "aula_extra", "outro"] as const;
      const kind = kinds.find((k) => k === a.kind) ?? "outro";
      const materia = materiaMatch;
      return {
        ok: true,
        draft: {
          tipo: "evento",
          titulo,
          texto: s(a.texto),
          urgente: a.urgente === true,
          grupos,
          evento: { kind, data, hora, local: s(a.local) || null, materia, conteudo: s(a.conteudo) || null },
        },
      };
    }
    return { ok: true, draft: { tipo: "aviso", titulo, texto: s(a.texto) || clean, urgente: a.urgente === true, grupos } };
  } catch (e) {
    if (!(e instanceof LlmUnavailableError)) console.error("[publicar] rascunho falhou:", e instanceof Error ? e.message : e);
    const [first, ...rest] = clean.split("\n");
    return { ok: true, draft: { tipo: "aviso", titulo: clip(first, 80), texto: rest.join("\n").trim() || first, urgente: false, grupos: [] } };
  }
}

const KIND_LABEL = { prova: "Prova", entrega: "Entrega", feriado: "Feriado", aula_extra: "Aula extra", outro: "Evento" } as const;

/** Prévia para conferir no WhatsApp. */
export function previewText(d: Draft): string {
  const para = d.grupos.length ? d.grupos.join(", ") : "turma toda";
  const lines = ["📝 *Prévia, confira antes de publicar*", ""];
  if (d.tipo === "prova" && d.prova) {
    const p = d.prova;
    const when = p.data ? `${fmtWhen(localToIso(p.data, p.hora), !p.hora)}${p.hora && p.horaFim ? ` até ${p.horaFim}` : ""}` : null;
    lines.push(
      `*Matéria da prova: ${d.titulo}*`,
      `Data: ${when ?? "não informada (se a prova já tiver data no portal, ela é mantida)"}`,
      ...(p.local ? [`Local: ${p.local}`] : []),
      "",
      p.conteudo ? `*O que cai:*\n${clip(p.conteudo, 1500)}` : "O que cai: não informado (se já estiver no portal, é mantido).",
      "",
      `Para: ${para}. Se essa prova já existe no portal, eu atualizo. Entra em Matéria das provas, na agenda, e o grupo recebe na hora.`,
    );
  } else if (d.tipo === "evento" && d.evento) {
    const e = d.evento;
    const iso = localToIso(e.data, e.hora);
    lines.push(
      `*${KIND_LABEL[e.kind]}: ${d.titulo}*`,
      `Quando: ${fmtWhen(iso, !e.hora)}`,
      ...(e.materia ? [`Matéria: ${e.materia}`] : []),
      ...(e.local ? [`Local: ${e.local}`] : []),
      ...(e.conteudo ? [`Conteúdo da prova: ${e.conteudo}`] : []),
      ...(d.texto ? ["", d.texto] : []),
      "",
      `Para: ${para}. Entra na agenda do portal e o grupo é avisado em uns 10 minutos.`,
    );
  } else {
    lines.push(`*${d.titulo}*${d.urgente ? " _(urgente)_" : ""}`, "", clip(d.texto, 1500), "", `Para: ${para}. Vai para o portal e para o grupo agora.`);
  }
  lines.push("", "Responda *OK* para publicar, *cancelar* para desistir, ou mande o texto corrigido.");
  return lines.join("\n");
}

/** Publica de fato (depois do OK). Devolve a mensagem de confirmação. */
export async function publishDraft(db: Db, staffId: string, d: Draft): Promise<string> {
  const lists = await loadLists(db);
  if (!lists) return "Não há semestre ativo no portal; não publiquei.";
  const groupIds = d.grupos.map((n) => lists.groups.find((g) => g.name === n)?.id).filter((g): g is string => Boolean(g));
  const base = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/+$/, "") ?? "";

  if (d.tipo === "prova" && d.prova) return publishExam(db, staffId, d, lists, groupIds);

  if (d.tipo === "evento" && d.evento) {
    const e = d.evento;
    const subjectId = e.materia ? (lists.subjects.find((s) => s.name === e.materia)?.id ?? null) : null;
    const description = [e.conteudo ? `Conteúdo: ${e.conteudo}` : null, d.texto || null].filter(Boolean).join("\n\n") || null;
    // Evento de vários grupos: um por grupo (a agenda filtra por grupo prático).
    const targets = groupIds.length ? groupIds : [null];
    const rows = targets.map((g) => ({
      semester_id: lists.semester.id,
      subject_id: subjectId,
      practical_group_id: g,
      kind: e.kind,
      title: d.titulo,
      description,
      location: e.local,
      starts_at: localToIso(e.data, e.hora),
      all_day: !e.hora,
      created_by: staffId,
    }));
    const { data, error } = await db.from("calendar_events").insert(rows).select("id");
    if (error || !data?.length) {
      console.error("[publicar] evento:", error?.message);
      return "Não consegui publicar na agenda. Tente de novo ou use o painel.";
    }
    await audit(staffId, "event.create.whatsapp", "calendar_event", data[0].id, { kind: e.kind, groups: groupIds });
    return `✅ Publicado na agenda. O grupo recebe o aviso em uns 10 minutos (se precisar corrigir, edite no painel antes).${base ? `\n${base}/${lists.semester.code}/calendario` : ""}`;
  }

  const id = crypto.randomUUID();
  const { error } = await db.from("announcements").insert({
    id,
    semester_id: lists.semester.id,
    title: d.titulo,
    body_md: d.texto,
    audience: groupIds.length ? "groups" : "all",
    is_urgent: d.urgente,
    is_official: false,
    pinned: false,
    send_whatsapp: true,
    send_email: d.urgente,
    status: "published",
    published_at: new Date().toISOString(),
    created_by: staffId,
  });
  if (error) {
    console.error("[publicar] aviso:", error.message);
    return "Não consegui publicar o aviso. Tente de novo ou use o painel.";
  }
  if (groupIds.length) {
    await db.from("announcement_groups").insert(groupIds.map((g) => ({ announcement_id: id, practical_group_id: g })));
  }
  let whatsapp = "";
  try {
    const r = await queueAnnouncementWhatsApp(
      db,
      { id, semester_id: lists.semester.id, title: d.titulo, body_md: d.texto, audience: groupIds.length ? "groups" : "all", is_official: false, is_urgent: d.urgente },
      groupIds,
      lists.semester.code,
    );
    whatsapp = r.noTargets
      ? " Nenhum grupo de WhatsApp cadastrado para esse público: ficou só no portal."
      : r.queued
        ? " Já está na fila do grupo."
        : "";
  } catch (e) {
    console.error("[publicar] fila:", e instanceof Error ? e.message : e);
    whatsapp = " Não entrou na fila do WhatsApp; reenvie pelo painel.";
  }
  await audit(staffId, "announcement.publish.whatsapp", "announcement", id, { groups: groupIds, urgent: d.urgente });
  return `✅ Aviso publicado no portal.${whatsapp}${base ? `\n${base}/${lists.semester.code}/avisos/${id}` : ""}`;
}

/**
 * Prova pelo privado → exams (contrato em docs/materia-das-provas.md). Uma prova por
 * (matéria, tipo, grupo prático, complemento): se já existe, atualiza só os campos
 * que vieram; senão cria. Depois enfileira no WhatsApp (mesma função do site).
 */
async function publishExam(db: Db, staffId: string, d: Draft, lists: Lists, groupIds: string[]): Promise<string> {
  const p = d.prova!;
  const subjectId = lists.subjects.find((s) => s.name === p.materia)?.id;
  if (!subjectId) return "Não achei essa matéria no portal; não publiquei.";
  const starts_at = p.data ? localToIso(p.data, p.hora) : null;
  const ends_at = p.data && p.hora && p.horaFim ? localToIso(p.data, p.horaFim) : null;
  const base = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/+$/, "") ?? "";

  const { data: existing, error: readError } = await db
    .from("exams")
    .select("id, label, practical_group_id")
    .eq("subject_id", subjectId)
    .eq("kind", p.kind);
  if (readError) {
    console.error("[publicar] prova:", readError.message);
    return "Não consegui consultar as provas do portal. Tente de novo ou use o painel.";
  }

  const select = "id, semester_id, kind, label, practical_group_id, starts_at, ends_at, all_day, location, content_md, subjects(name), exam_files(id)";
  const label = (p.rotulo ?? "").toLowerCase();
  const results: string[] = [];
  let queued = 0;
  let noTargets = false;
  let failedQueue = false;
  for (const g of groupIds.length ? groupIds : [null]) {
    const found = (existing ?? []).find((e) => e.practical_group_id === g && (e.label ?? "").toLowerCase() === label);
    const changes = {
      ...(starts_at ? { starts_at, ends_at, all_day: !p.hora } : {}),
      ...(p.local ? { location: p.local } : {}),
      ...(p.conteudo ? { content_md: p.conteudo } : {}),
      status: "publicado",
      updated_by: staffId,
    };
    const query = found
      ? db.from("exams").update(changes).eq("id", found.id)
      : db.from("exams").insert({
          semester_id: lists.semester.id,
          subject_id: subjectId,
          kind: p.kind,
          label: p.rotulo,
          practical_group_id: g,
          starts_at,
          ends_at,
          all_day: starts_at ? !p.hora : false,
          location: p.local,
          content_md: p.conteudo,
          status: "publicado",
          source: "whatsapp",
          created_by: staffId,
          updated_by: staffId,
        });
    const { data, error } = await query.select(select).single();
    if (error || !data) {
      console.error("[publicar] prova:", error?.message);
      return "Não consegui salvar a prova. Tente de novo ou use o painel.";
    }
    results.push(found ? "atualizada" : "publicada");
    await audit(staffId, found ? "exam.update.whatsapp" : "exam.create.whatsapp", "exam", data.id, { kind: p.kind, group: g });
    try {
      const r = await queueExamWhatsApp(
        db,
        { ...data, subject_name: data.subjects?.name ?? p.materia, files_count: data.exam_files?.length ?? 0 },
        lists.semester.code,
      );
      queued += r.queued;
      noTargets ||= r.noTargets;
    } catch (e) {
      console.error("[publicar] fila da prova:", e instanceof Error ? e.message : e);
      failedQueue = true;
    }
  }

  const verb = results.every((r) => r === "atualizada") ? "atualizada" : "publicada";
  const whatsapp = failedQueue
    ? " Não entrou na fila do WhatsApp; salve de novo pelo painel para reenviar."
    : queued
      ? " Já está na fila do grupo."
      : noTargets
        ? " Nenhum grupo de WhatsApp cadastrado para esse público: ficou só no portal."
        : " Nada mudou para o grupo, então não reenviei.";
  return `✅ ${d.titulo} ${verb} em Matéria das provas${starts_at ? " e na agenda" : ""}.${whatsapp}${base ? `\n${base}/${lists.semester.code}/provas` : ""}`;
}
