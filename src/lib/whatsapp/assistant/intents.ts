/**
 * Atalhos sem IA: mensagens curtas e óbvias ("câmbio", "aula hoje", "provas")
 * são respondidas direto pelo código, na hora e sem gastar cota da IA.
 * Puro (sem imports) para testar com `node --test`.
 */

export type FastIntent =
  | { tool: "cambio" }
  | { tool: "ponte" }
  | { tool: "valores" }
  | { tool: "provas" }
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
  if (only(["materia", "materias", "conteudo", "conteudos", "cai", "caem", "prova", "provas", "das", "dos"]) && has("materia", "materias", "conteudo", "conteudos", "cai", "caem"))
    return { tool: "provas" };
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
  return /^(aviso|avisa|avisar|publica|publicar|prova|provas|p1|p2|p3|pf|prova final|recuperatoria|entrega|feriado|aula extra|evento|agenda|materia d[ao]s? (prova|provas|p1|p2|p3|pf)|conteudo d[ao]s? (prova|p1|p2|p3|pf))\b/.test(t) && t.split(" ").length >= 3;
}

/** Resposta à prévia: "ok", "pode", "sim, publica" → ok; "cancela", "não" → cancel. */
export function parseConfirm(text: string): "ok" | "cancel" | null {
  const t = norm(text);
  if (/^(ok|okay|sim|pode|pode publicar|publica|publique|manda|confirmo|confirmar|isso|beleza|blz|s)( (pode|publica|publicar|manda|isso))?$/.test(t)) return "ok";
  if (/^(0|menu|cancela|cancelar|nao|n|desiste|deixa|deixa pra la|esquece|para)$/.test(t)) return "cancel";
  return null;
}

export type Route = { tool: string; args: Record<string, string> };

/**
 * Plano B sem IA (todos os provedores fora do ar ou cota estourada): escolhe a
 * consulta pelo assunto da pergunta. Sempre responde com dado do portal, nunca
 * com texto inventado.
 */
export function routeWithoutAi(text: string): Route | null {
  const t = norm(text);
  const has = (re: RegExp) => re.test(t);
  if (has(/\b(justific\w*|atestado|abon\w*)\b/)) return { tool: "links", args: { busca: text } };
  if (has(/\b(minhas? faltas?|quantas faltas|faltas? (eu )?tenho|faltei|posso faltar)\b/)) return { tool: "minhas_faltas", args: {} };
  if (has(/\b(cambio|cotacao|dolar|guarani|reais?)\b/)) return { tool: "cambio", args: {} };
  if (has(/\b(ponte|aduana|travessia|fila)\b/)) return { tool: "ponte", args: {} };
  if (has(/\b(mensalidade|boleto|matricula|valor|valores|quanto custa)\b/)) return { tool: "valores", args: {} };
  if (has(/\b(vaquinha|pix|contribuicao)\b/)) return { tool: "vaquinhas", args: {} };
  if (has(/\b(compra|lote|jaleco)\b/)) return { tool: "compras", args: {} };
  if (has(/\b(reuniao|assembleia|pauta)\b/)) return { tool: "reunioes", args: {} };
  if (has(/\b(aula|aulas|horario|horarios|sala|grade)\b/)) {
    const dia = has(/\bamanha\b/) ? "amanha" : has(/\bsemana\b/) ? "semana" : "hoje";
    return { tool: "horario", args: { dia } };
  }
  if (has(/\b(o que cai|que vai cair|cai na|caem|materia d[ao]s? (prova|p1|p2|p3|pf|final)|conteudo d[ao]s? (prova|p1|p2|p3|pf|final))\b/)) {
    const prova = t.match(/\b(p ?[123]|pf|final|recupera\w*)\b/)?.[1];
    const materia = t
      .replace(/\b(o|a|os|as|que|vai|cai|caem|cair|na|no|da|do|de|das|dos|materia|conteudo|prova|provas|p ?[123]|pf|final|recupera\w*|qual|quais|e)\b/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    return { tool: "provas", args: { ...(prova ? { prova } : {}), ...(materia.length >= 3 ? { materia } : {}) } };
  }
  if (has(/\b(prova|provas|p1|p2|p3|pf|final|recuperacao|entrega|trabalho|feriado|agenda|calendario)\b/)) {
    const tipo = has(/\b(entrega|trabalho)\b/) ? "entrega" : has(/\bferiado\b/) ? "feriado" : has(/\b(prova|provas|p1|p2|p3|pf|final|recuperacao)\b/) ? "prova" : "todos";
    const materia = t
      .replace(/\b(quando|qual|quais|e|a|o|as|os|de|da|do|que|dia|data|hora|vai|ser|tem|prova|provas|entrega|trabalho|feriado|agenda|calendario|proxima|proximas|proximo)\b/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    return { tool: "agenda", args: { tipo, ...(materia.length >= 3 ? { materia } : {}) } };
  }
  if (has(/\b(aviso|avisos|comunicado|recado|novidade)\b/)) return { tool: "avisos", args: {} };
  if (has(/\b(link|links|secretaria|atestado|documento|formulario|site)\b/)) return { tool: "links", args: { busca: text } };
  return { tool: "perguntas_frequentes", args: { busca: text } };
}
