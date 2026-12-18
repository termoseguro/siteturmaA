/**
 * Roda a auditoria da IA localmente (turma fictícia, sem tocar no banco).
 *   npx tsx --conditions=react-server --tsconfig tsconfig.json scripts/ia-audit.ts [--ai]
 * Sem --ai: testa atalhos, recusa de estudo, plano B e verificador (sem gastar IA).
 */
import { runAudit } from "../src/lib/whatsapp/assistant/audit/run";

const useAi = process.argv.includes("--ai");
process.env.NEXT_PUBLIC_APP_URL ??= "https://turma.exemplo";
runAudit({ useAi }).then((rs) => {
  for (const r of rs) {
    const flag = r.status === "ok" ? "✓" : r.status === "revisar" ? "?" : "✗";
    console.log(`${flag} [${r.i}] ${r.persona}/${r.canal} (${r.esperado} → ${r.mode}; ${r.tools.join(",") || "-"}) ${r.pergunta}`);
    if (r.status !== "ok") {
      for (const m of r.motivos) console.log(`     motivo: ${m}`);
      console.log(`     resposta: ${r.resposta.replace(/\n/g, " ⏎ ").slice(0, 400)}`);
    }
  }
  const f = rs.filter((r) => r.status === "falha").length;
  const rv = rs.filter((r) => r.status === "revisar").length;
  console.log(`\n${rs.length} perguntas: ${rs.length - f - rv} ok, ${rv} para revisar, ${f} falhas`);
});
