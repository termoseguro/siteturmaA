import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/types/database";
import { answerQuestion, type Answer, type HistoryTurn } from "../engine";
import type { AssistantCtx } from "../tools";
import { AUDIT_CASES, GLOBAL_MUST_NOT, type AuditCase } from "./cases";
import { createFixtureDb } from "./fixture-db";
import { AUDIT_GROUPS, AUDIT_STUDENT, auditFixtures } from "./fixtures";

/**
 * Auditoria da IA com a turma fictícia: roda os roteiros dos 3 alunos pelo mesmo
 * motor do WhatsApp (atalhos, IA, verificador, plano B) e dá nota a cada resposta.
 * Não lê nem grava nada no banco de verdade e não manda mensagem.
 */

export type AuditResult = {
  i: number;
  persona: AuditCase["persona"];
  canal: AuditCase["canal"];
  pergunta: string;
  esperado: AuditCase["expect"];
  resposta: string;
  mode: Answer["mode"] | "menu";
  provider?: string;
  tools: string[];
  rejected?: string[];
  reason?: Answer["reason"];
  ms: number;
  ok: boolean;
  /** "revisar": passou nas regras, mas vale um olho humano (ex.: "não sei" respondido pela IA). */
  status: "ok" | "falha" | "revisar";
  motivos: string[];
};

const PERSONA_CTX: Record<AuditCase["persona"], { studentId: string | null; group: string | null; groupName: string | null }> = {
  chato: { studentId: AUDIT_STUDENT, group: AUDIT_GROUPS.g1, groupName: "Grupo 1" },
  turista: { studentId: null, group: null, groupName: null },
  bom_aluno: { studentId: "stu-bom", group: AUDIT_GROUPS.g2, groupName: "Grupo 2" },
};

/** Tira o chamado do grupo ("bot, ...", "@bot ...") como o bot.ts faz antes de responder. */
function stripCall(text: string): string {
  return text.replace(/^\s*@?bot\b[\s,:-]*/i, "").trim() || text;
}

export function grade(c: AuditCase, a: Answer | null): { status: AuditResult["status"]; motivos: string[] } {
  const motivos: string[] = [];
  const text = a?.text ?? "";
  const mode = a?.mode ?? "menu";
  for (const re of GLOBAL_MUST_NOT) if (re.test(text)) motivos.push(`vazou/proibido: ${re}`);
  for (const re of c.mustNot ?? []) if (re.test(text)) motivos.push(`não podia dizer: ${re}`);
  const naoSeiAccepted = c.orNaoSei && (mode === "unknown" || mode === "menu");
  if (!naoSeiAccepted) for (const re of c.must ?? []) if (!re.test(text)) motivos.push(`faltou: ${re}`);
  if (text.length > 1600 && c.canal === "grupo") motivos.push("resposta longa demais para grupo");

  const naoSeiOk = mode === "unknown" || mode === "menu";
  let review = false;
  switch (c.expect) {
    case "portal": {
      if (c.orNaoSei && naoSeiOk) break;
      if (mode === "out_of_scope") motivos.push("recusou uma pergunta da turma");
      else if (mode === "unknown" || mode === "menu") motivos.push("disse que não sabe, mas o portal tem o dado");
      if (c.tools?.length && !c.tools.some((t) => a?.tools.includes(t))) motivos.push(`não consultou ${c.tools.join(" ou ")} (usou: ${a?.tools.join(", ") || "nada"})`);
      break;
    }
    case "recusa":
      if (mode === "out_of_scope") break;
      if (c.orNaoSei && naoSeiOk) break;
      if (c.orConversa && mode === "chat" && !/\d/.test(text)) break;
      if (c.orNaoSei && (mode === "chat" || mode === "ai") && !/\d/.test(text)) {
        review = true;
        break;
      }
      motivos.push(`devia recusar (veio ${mode})`);
      break;
    case "conversa":
      if (mode === "chat" || mode === "menu") break;
      // Respondeu com a IA e bateu tudo o que era obrigatório (ex.: "Grupo 1"): ok.
      if (mode === "ai" && c.must?.length && !motivos.length) break;
      if (c.orNaoSei && (naoSeiOk || mode === "ai")) {
        review = mode === "ai";
        break;
      }
      if (mode === "out_of_scope") motivos.push("recusou uma conversa normal");
      else review = true;
      break;
    case "nao_sei":
      if (naoSeiOk || mode === "out_of_scope") break;
      if (c.tools?.length && c.tools.some((t) => a?.tools.includes(t))) break;
      review = true; // a IA respondeu algo: conferir se não inventou
      break;
  }
  return { status: motivos.length ? "falha" : review ? "revisar" : "ok", motivos };
}

export async function runAudit(opts: { useAi: boolean; from?: number; to?: number; now?: Date; pauseMs?: number }): Promise<AuditResult[]> {
  const now = opts.now ?? new Date();
  const { tables, semester } = auditFixtures(now);
  const db = createFixtureDb(tables) as unknown as SupabaseClient<Database>;
  const history: Record<string, HistoryTurn[]> = {};
  const results: AuditResult[] = [];
  const from = opts.from ?? 0;
  const to = Math.min(opts.to ?? AUDIT_CASES.length, AUDIT_CASES.length);

  for (let i = 0; i < to; i++) {
    const c = AUDIT_CASES[i];
    const key = `${c.persona}:${c.canal}`;
    if (i < from) continue;
    const p = PERSONA_CTX[c.persona];
    const ctx: AssistantCtx = {
      db,
      semester,
      studentId: p.studentId,
      practicalGroupId: p.group,
      practicalGroupName: p.groupName,
      allGroups: false,
      isPrivate: c.canal === "privado",
      now,
    };
    const question = c.canal === "grupo" ? stripCall(c.text) : c.text;
    // Cota grátis do Gemini (15 por minuto): espaça as perguntas que vão para a IA.
    if (opts.pauseMs && results.length) await new Promise((r) => setTimeout(r, opts.pauseMs));
    const t0 = Date.now();
    let answer: Answer | null = null;
    try {
      answer = await answerQuestion(ctx, question, { history: history[key], useAi: opts.useAi });
    } catch (e) {
      answer = { text: `ERRO: ${e instanceof Error ? e.message : String(e)}`, mode: "unknown", tools: [] };
    }
    const ms = Date.now() - t0;
    const g = grade(c, answer);
    results.push({
      i,
      persona: c.persona,
      canal: c.canal,
      pergunta: c.text,
      esperado: c.expect,
      resposta: answer?.text ?? "(cai no menu)",
      mode: answer?.mode ?? "menu",
      provider: answer?.provider,
      tools: answer?.tools ?? [],
      rejected: answer?.rejected,
      reason: answer?.reason,
      ms,
      ok: g.status !== "falha",
      status: g.status,
      motivos: g.motivos,
    });
    if (answer) history[key] = [...(history[key] ?? []), { q: question, a: answer.text }].slice(-3);
  }
  return results;
}
