import { createHash } from "node:crypto";

import { AUDIT_CASES } from "@/lib/whatsapp/assistant/audit/cases";
import { runAudit } from "@/lib/whatsapp/assistant/audit/run";
import { safeEqual } from "@/lib/whatsapp/secret";

/**
 * Auditoria da IA com a turma fictícia (src/lib/whatsapp/assistant/audit).
 * GET /api/ia-audit?token=...&from=0&to=4[&ai=0]
 *
 * Não lê nem grava dados reais e não manda mensagem: só roda os roteiros dos
 * alunos fictícios pelo motor do bot e devolve as notas em JSON. O token é
 * derivado do CRON_SECRET (sha256 de "ia-audit:" + CRON_SECRET, 32 primeiros
 * caracteres), para o segredo do cron não aparecer em URL.
 */
export const maxDuration = 300;
export const dynamic = "force-dynamic";

function auditToken(): string | null {
  const secret = process.env.CRON_SECRET;
  return secret ? createHash("sha256").update(`ia-audit:${secret}`).digest("hex").slice(0, 32) : null;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  if (!safeEqual(url.searchParams.get("token"), auditToken())) {
    return Response.json({ error: "Não autorizado." }, { status: 401 });
  }
  const from = Math.max(0, Number(url.searchParams.get("from") ?? 0) || 0);
  const to = Math.min(AUDIT_CASES.length, Number(url.searchParams.get("to") ?? from + 4) || from + 4);
  const useAi = url.searchParams.get("ai") !== "0";
  const results = await runAudit({ useAi, from, to, pauseMs: useAi ? 4000 : 0 });
  return Response.json(
    { total: AUDIT_CASES.length, from, to, useAi, results },
    { headers: { "Cache-Control": "no-store" } },
  );
}
