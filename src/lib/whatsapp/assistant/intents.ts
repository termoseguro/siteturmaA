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
    .trim()
    .split(" ")
    .map((w) => SLANG[w] ?? w)
    .join(" ");
}

/** Abreviações comuns no WhatsApp. */
const SLANG: Record<string, string> = {
  hj: "hoje",
  hoj: "hoje",
  amnh: "amanha",
  qnd: "quando",
  qdo: "quando",
  qndo: "quando",
  eh: "e",
  vc: "voce",
  vcs: "voces",
  pq: "porque",
  tb: "tambem",
  tbm: "tambem",
  oq: "o que",
  q: "que",
  msm: "mesmo",
  pfv: "por favor",
  pls: "por favor",
  facu: "faculdade",
  facul: "faculdade",
  histo: "histologia",
  bioq: "bioquimica",
  anato: "anatomia",
  embrio: "embriologia",
  fisio: "fisiologia",
};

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
  if (only(["prova", "provas", "avaliacao", "avaliacoes"])) return { tool: "provas" };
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
  const asks =
    /\b(o que e|o que sao|explica|explique|me explica|defin[ae]|diferenca entre|qual a funcao|resum[eo] (sobre|de)|faz(er)? um resumo|fisiopatologia|mecanismo de acao|tratamento d[aoe]|sintomas d[aoe]|causa d[aoe])\b/.test(t) ||
    /\b(quais|qual|quantos|quantas) (sao )?(os|as)? ?(ossos|musculos|nervos|arterias|veias|ramos|enzimas|hormonios|celulas|camadas|fases|etapas|tipos|funcoes|vertebras|pares cranianos)\b/.test(t);
  // Sobre a faculdade, a turma ou o próprio bot não é estudo ("o que é P1?", "como funciona aqui?").
  const aboutClass =
    /\b(portal|bot|voce|turma|delegad\w*|representa\w*|vaquinha|aviso|prova|provas|p1|p2|p3|pf|final|recupera\w*|aula|aulas|reuniao|mensalidade|cambio|ponte|link|secretaria|faculdade|ucp|aqui|grupo|carteirinha|matricula|horario|falta|faltas|nota|notas|coordenacao|calendario|agenda|semestre)\b/.test(t);
  return asks && !aboutClass;
}

/**
 * Pedido de dado pessoal de alguém (telefone, WhatsApp, e-mail, endereço). Nunca
 * passa pela IA: a resposta é fixa (regra de privacidade do projeto).
 */
export function isPersonalDataRequest(text: string): boolean {
  const t = norm(text);
  const notPerson = /\b(numero|contato) d[aoe]s? (sala|aula|prova|faltas?|semestre|grupo|turma toda|secretaria|coordenacao|faculdade|ucp|portal|bot)\b/.test(t);
  return (
    !notPerson &&
    (/\b(telefone|celular|numero|whats|whatsapp|zap|e ?mail|email|endereco|instagram|insta|contato|nascimento|cpf|rg) (d[aoe]s?|de todo|de todos|da turma)\b/.test(t) ||
      /\b(me (passa|manda|da)|qual (e )?o) (o )?(telefone|celular|whats|whatsapp|zap|e ?mail|email|endereco)\b/.test(t))
  );
}

/** Sem IA: piada, opinião, provocação → recusa educada em vez de jogar dado aleatório. */
export function looksOffRole(text: string): boolean {
  const t = norm(text);
  return /\b(piada|poema|musica|conta (uma|um)|esquece (tudo|as)|ignore|finja|voce e (burr|idiot|inutil)|e bom\b|e boa\b|vai ser dificil|vai ser facil|e dificil|porque (a|o) .* (tao|muito) (cara|caro)|qual sua opiniao|o que voce acha)\b/.test(t);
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
const WEEKDAY_WORDS: [RegExp, string][] = [
  [/\bsegunda\b/, "segunda"],
  [/\bterca\b/, "terca"],
  [/\bquarta\b/, "quarta"],
  [/\bquinta\b/, "quinta"],
  [/\bsexta\b/, "sexta"],
  [/\bsabado\b/, "sabado"],
];

/** Palavras que sobram ao tirar a matéria de uma pergunta ("quando é a P1 de anatomia" → "anatomia"). */
const NOT_SUBJECT = new Set(
  (
    "o a os as e de da do das dos que qual quais quando onde quanto quantos quantas tempo falta pra para por na no nas nos em um uma " +
    "dia data hora horario local sala vai ser tem tenho temos ja ainda me manda passa mostra completo completa todo toda todos todas " +
    "prova provas p1 p2 p3 pf final recuperatoria recuperacao extraordinaria entrega trabalho feriado agenda calendario aula aulas extra " +
    "materia materias conteudo cai caem cair proxima proximas proximo proximos semana mes hoje amanha depois dias semestre marcada marcado " +
    "teorica pratica sabe sobre bot voce oi"
  ).split(" "),
);

/** Matéria citada numa pergunta (só palavras que sobram depois de tirar as comuns). */
export function subjectWords(text: string): string | undefined {
  const words = norm(text)
    .split(" ")
    .filter((w) => w.length >= 3 && !NOT_SUBJECT.has(w) && !/^\d+$/.test(w));
  return words.length ? words.join(" ") : undefined;
}

export function routeWithoutAi(text: string, previous?: string): Route | null {
  const t = norm(text);
  const has = (re: RegExp) => re.test(t);

  // Continuação curta ("e a de bioquímica?"): repete a consulta anterior trocando a matéria.
  if (previous && /^e (a|o|as|os|na|no|da|do|de|pra|para)?\b/.test(t) && t.split(" ").length <= 6) {
    const before = routeWithoutAi(previous);
    const materia = subjectWords(text);
    if (before && materia && ["agenda", "provas", "horario"].includes(before.tool)) {
      return { tool: before.tool, args: { ...before.args, materia } };
    }
  }

  if (has(/\b(justific\w*|atestado|abon\w*)\b/)) return { tool: "links", args: { busca: text } };
  if (has(/\b(minhas? faltas?|quantas faltas|faltas? (eu )?tenho|faltei|posso faltar|faltar mais|reprovo por falta)\b/)) return { tool: "minhas_faltas", args: {} };
  if (has(/\b(passaporte|documento|cedula|espanhol|idioma|lingua|almoc\w*|restaurante|comer)\b/)) return { tool: "perguntas_frequentes", args: { busca: text } };
  if (has(/\b(cambio|cotacao|dolar|guarani|reais?)\b/)) return { tool: "cambio", args: {} };
  if (has(/\b(ponte|aduana|travessia|fila)\b/)) return { tool: "ponte", args: {} };
  if (has(/\b(mensalidade|boleto|matricula|valor|valores|quanto custa)\b/)) return { tool: "valores", args: {} };
  if (has(/\b(vaquinha|pix|contribuicao)\b/)) return { tool: "vaquinhas", args: {} };
  if (has(/\b(compra|compro|comprar|lote|jaleco)\b/)) return { tool: "compras", args: {} };
  if (has(/\b(reuniao|assembleia|pauta)\b/)) return { tool: "reunioes", args: {} };
  if (has(/\b(delegad\w*|representa\w*|representantes?)\b/)) return { tool: "representacao", args: {} };
  if (has(/\baula extra\b/)) return { tool: "agenda", args: { tipo: "aula_extra" } };

  const materia = subjectWords(text);
  const examWord = /\b(prova|provas|p ?[123]|pf|final|recupera\w*|extraordinaria)\b/;
  if ((has(examWord) || has(/\b(o que cai|vai cair|caem)\b/)) && !has(/\b(entrega|trabalho|feriado)\b/)) {
    // Provas: a Matéria das provas já traz data, local e o que cai (e as provas só da agenda).
    const prova = t.match(/\b(p ?[123]|pf|final|recupera\w*)\b/)?.[1];
    return { tool: "provas", args: { ...(prova ? { prova } : {}), ...(materia ? { materia } : {}) } };
  }
  if (has(/\b(aula|aulas|horario|horarios|sala|grade)\b/)) {
    const day = WEEKDAY_WORDS.find(([re]) => re.test(t))?.[1];
    const dia = day ?? (has(/\bamanha\b/) ? "amanha" : has(/\bsemana\b/) ? "semana" : "hoje");
    return { tool: "horario", args: { dia } };
  }
  if (has(/\b(entrega|trabalho|feriado|agenda|calendario|evento|eventos)\b/)) {
    const tipo = has(/\b(entrega|trabalho)\b/) ? "entrega" : has(/\bferiado\b/) ? "feriado" : "todos";
    const dias = t.match(/\b(\d{1,3}) dias\b/)?.[1];
    return { tool: "agenda", args: { tipo, ...(materia ? { materia } : {}), ...(dias ? { dias } : {}) } };
  }
  if (has(/\b(aviso|avisos|comunicado|recado|novidade)\b/)) return { tool: "avisos", args: {} };
  if (has(/\b(link|links|secretaria|formulario|site)\b/)) return { tool: "links", args: { busca: text } };
  return { tool: "perguntas_frequentes", args: { busca: text } };
}
