/**
 * Atalhos sem IA: mensagens curtas e óbvias ("câmbio", "aula hoje", "provas")
 * são respondidas direto pelo código, na hora e sem gastar cota da IA.
 * Puro (sem imports) para testar com `node --test`.
 */

export type FastIntent =
  | { tool: "cambio" }
  | { tool: "ponte" }
  | { tool: "valores" }
  | { tool: "agenda"; tipo: "prova" | "todos" }
  | { tool: "horario"; dia: "hoje" | "amanha" | "semana" };

function norm(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[*_~?!.,;:]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Palavras que não mudam o sentido de uma pergunta curta. */
const FILLER = new Set([
  "qual", "quais", "quanto", "quanta", "como", "ta", "esta", "o", "a", "os", "as", "e", "de", "do", "da", "no", "na",
  "hoje", "agora", "ai", "pfv", "pf", "por", "favor", "me", "manda", "mostra", "ver", "tem", "que", "pra", "para",
  "minha", "meu", "minhas", "meus", "nossa", "nosso", "proxima", "proximas", "proximo", "proximos", "sao", "vai", "ser",
]);

/**
 * Só dispara com mensagem curta (até 6 palavras) em que TODA palavra é do
 * atalho ou "enchimento". Qualquer detalhe a mais ("prova de anatomia") vai
 * para a IA, que filtra melhor.
 */
export function detectFastIntent(text: string): FastIntent | null {
  const t = norm(text);
  if (!t) return null;
  const words = t.split(" ");
  if (words.length > 6) return null;
  const core = words.filter((w) => !FILLER.has(w));
  const has = (...ws: string[]) => core.some((w) => ws.includes(w));
  const only = (allowed: string[]) => core.length > 0 && core.every((w) => allowed.includes(w));

  if (only(["cambio", "cotacao", "dolar", "real", "guarani", "guaranis", "dolares", "reais"])) return { tool: "cambio" };
  if (only(["ponte", "fila", "camera", "transito", "amizade", "aduana"]) && has("ponte", "aduana")) return { tool: "ponte" };
  if (only(["mensalidade", "mensalidades", "valor", "valores", "custa", "boleto"]) && has("mensalidade", "mensalidades"))
    return { tool: "valores" };
  if (only(["prova", "provas", "avaliacao", "avaliacoes"])) return { tool: "agenda", tipo: "prova" };
  if (only(["agenda", "calendario", "eventos", "datas"])) return { tool: "agenda", tipo: "todos" };

  const scheduleWords = ["aula", "aulas", "horario", "horarios", "grade", "sala", "salas", "tenho", "semana", "amanha"];
  if (only(scheduleWords) && has("aula", "aulas", "horario", "horarios", "grade", "sala", "salas")) {
    if (words.includes("amanha")) return { tool: "horario", dia: "amanha" };
    if (words.includes("semana") || has("grade")) return { tool: "horario", dia: "semana" };
    return { tool: "horario", dia: "hoje" };
  }
  return null;
}

/**
 * Pergunta de estudo/conhecimento geral? A IA é só a secretária da turma
 * (decisão do Rafael, 2026-12-14). Isto é uma rede de segurança barata; a
 * IA também recusa sozinha pelo prompt.
 */
export function looksLikeStudyQuestion(text: string): boolean {
  const t = norm(text);
  return /\b(o que e|o que sao|explica|explique|me explica|defin[ae]|diferenca entre|como funciona|qual a funcao|resum[eo] (sobre|de)|fisiopatologia|mecanismo de acao)\b/.test(
    t,
  ) && !/\b(portal|bot|turma|delegad|vaquinha|aviso|prova|aula|reuniao|mensalidade|cambio|ponte|material|materiais|link|secretaria)\b/.test(t);
}

/**
 * Pedido de publicação pela representação no privado do bot. Começa com uma
 * destas palavras: "aviso", "publicar", "prova", "entrega", "feriado",
 * "aula extra", "evento", "agenda", "matéria da prova". Ex.:
 *   "aviso: amanhã não tem aula de Bioquímica"
 *   "prova de Anatomia dia 20/12 às 8h, matéria: membros superiores"
 */
export function isPublishCommand(text: string): boolean {
  const t = norm(text);
  return /^(aviso|avisa|avisar|publica|publicar|prova|provas|entrega|feriado|aula extra|evento|agenda|materia da prova|materia das provas|conteudo da prova)\b/.test(t) && t.split(" ").length >= 3;
}

/** Resposta à prévia: "ok", "pode", "sim, publica" → ok; "cancela", "não" → cancel. */
export function parseConfirm(text: string): "ok" | "cancel" | null {
  const t = norm(text);
  if (/^(ok|okay|sim|pode|pode publicar|publica|publique|manda|confirmo|confirmar|isso|beleza|blz|s)( (pode|publica|publicar|manda|isso))?$/.test(t)) return "ok";
  if (/^(0|menu|cancela|cancelar|nao|n|desiste|deixa|deixa pra la|esquece|para)$/.test(t)) return "cancel";
  return null;
}
