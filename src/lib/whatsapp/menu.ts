/**
 * Menu rápido do bot (módulo 7, sem IA): interpreta o texto recebido e monta as
 * respostas. Puro (sem banco, sem imports) para testar com `node --test`.
 * Formatação do WhatsApp: *negrito*, _itálico_.
 */

export type MenuChoice = "menu" | "exams" | "links" | "delegate" | "cancel";

/** Minúsculas, sem acento, sem pontuação nas pontas, espaços colapsados. */
export function normalizeText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[*_~]/g, "")
    .replace(/\s+/g, " ")
    .replace(/^[\s.,;:!?¡¿()-]+|[\s.,;:!?¡¿()-]+$/g, "");
}

const GREETINGS = new Set([
  "oi", "ola", "oie", "opa", "eae", "e ai", "bom dia", "boa tarde", "boa noite", "hola", "buenas",
  "menu", "ajuda", "help", "inicio", "comecar", "start", "voltar",
]);

/** Opção do menu escolhida num texto. null = não é uma opção (texto livre). */
export function parseMenuChoice(text: string): MenuChoice | null {
  const t = normalizeText(text);
  if (!t) return null;
  if (t === "0" || GREETINGS.has(t)) return "menu";
  if (t === "1" || t === "um" || /^(proximas )?provas?$/.test(t)) return "exams";
  if (t === "2" || t === "dois" || /^(links?( uteis)?|materiais)$/.test(t)) return "links";
  if (t === "3" || t === "tres" || /^(falar com o )?delegad[oa]$/.test(t)) return "delegate";
  if (/^(cancelar|cancela|sair|parar)$/.test(t)) return "cancel";
  return null;
}

export type GroupTrigger = { called: false } | { called: true; command: string };

/**
 * Em grupo o bot só fala quando chamado:
 *   "!provas", "! 1", "!menu"      → prefixo "!" seguido de algo
 *   "bot", "bot provas", "Bot, 2"  → começa com a palavra "bot"
 *   "@5595981123456 provas"        → menção ao número do bot
 * "!!!" ou "que bot chato" não chamam.
 */
export function parseGroupTrigger(text: string, botPhone?: string | null, mentioned?: string[] | null): GroupTrigger {
  const raw = text.trim();
  if (!raw) return { called: false };

  const bang = raw.match(/^!\s*([\p{L}\p{N}][\s\S]*)$/u);
  if (bang) return { called: true, command: bang[1].trim() };

  const word = raw.match(/^bot(?![\p{L}\p{N}])[\s,.:!-]*([\s\S]*)$/iu);
  if (word) return { called: true, command: word[1].trim() };

  const botDigits = (botPhone ?? "").replace(/\D/g, "");
  if (botDigits) {
    const mentionedBot = (mentioned ?? []).some((m) => m.replace(/\D/g, "") === botDigits);
    const tag = new RegExp(`@${botDigits}\\b`);
    if (mentionedBot || tag.test(raw)) {
      return { called: true, command: raw.replace(tag, "").trim() };
    }
  }
  return { called: false };
}

/** Comando de grupo → opção. Vazio ou desconhecido → menu. */
export function parseGroupCommand(command: string): MenuChoice {
  const choice = parseMenuChoice(command);
  return choice && choice !== "cancel" ? choice : "menu";
}

export type ExamLine = { when: string; title: string; group?: string | null; location?: string | null };
export type LinkLine = { title: string; url: string };

export function menuText(opts: { firstName?: string | null; intro?: string; group?: boolean }): string {
  const hello = opts.firstName ? `Oi, ${opts.firstName}!` : "Oi!";
  if (opts.group) {
    return [
      `${hello} Sou o bot da turma. Me chame assim:`,
      "*!provas*: próximas provas",
      "*!links*: links úteis",
      "*!delegado*: como falar com o delegado",
    ].join("\n");
  }
  return [
    opts.intro ?? `${hello} Sou o bot da turma. Responda com o número:`,
    "",
    "*1* Próximas provas",
    "*2* Links úteis",
    "*3* Falar com o delegado",
    "*0* Ajuda (este menu)",
  ].join("\n");
}

export function examsText(exams: ExamLine[], scope: string | null): string {
  const title = `*Próximas provas${scope ? ` (${scope})` : ""}*`;
  if (exams.length === 0) return `${title}\nNenhuma prova marcada no calendário por enquanto.`;
  const lines = exams.map((e) => {
    const extra = [e.group, e.location].filter(Boolean).join(", ");
    return `• ${e.when}: ${e.title}${extra ? ` _(${extra})_` : ""}`;
  });
  return [title, ...lines].join("\n");
}

export function linksText(links: LinkLine[], portalUrl: string | null): string {
  if (links.length === 0) {
    return portalUrl
      ? `Ainda não há links cadastrados. Confira no portal: ${portalUrl}`
      : "Ainda não há links cadastrados.";
  }
  const lines = links.map((l) => `• *${l.title}*\n  ${l.url}`);
  return ["*Links úteis*", ...lines, ...(portalUrl ? ["", `Tudo no portal: ${portalUrl}`] : [])].join("\n");
}

export const DELEGATE_PROMPT =
  "Escreva sua dúvida para o delegado numa mensagem só. Para desistir, mande *0*.";

export const DELEGATE_IN_GROUP =
  "Para falar com o delegado, me chame no privado e escolha a opção *3*. Assim sua dúvida não fica exposta no grupo.";

export function delegateConfirmText(shortId: string): string {
  return `Pronto, encaminhei sua dúvida ao delegado (protocolo *${shortId}*). Ele responde assim que puder.\n\nMande *0* para ver o menu.`;
}

export const QUESTION_LIMIT_TEXT =
  "Você já mandou várias dúvidas hoje. O delegado vai responder as que estão abertas; tente de novo amanhã.";

export const CANCELLED_TEXT = "Tudo bem, cancelado. Mande *0* para ver o menu.";

export const ONLY_TEXT = "Por enquanto eu só entendo mensagens de texto. Mande *0* para ver o menu.";

export const FALLBACK_INTRO = "Ainda não sei responder perguntas livres. Escolha uma opção:";
