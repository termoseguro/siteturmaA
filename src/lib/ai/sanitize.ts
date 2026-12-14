/**
 * Remove dados pessoais de qualquer texto antes de ir para uma API de IA.
 * Regra do projeto: telefone, e-mail e data de nascimento NUNCA saem para a IA.
 * Puro (sem imports) para testar com `node --test`.
 *
 * - E-mail → [e-mail]
 * - Telefone (8+ dígitos, com ou sem +, espaços, pontos, traços e parênteses) → [telefone]
 * - Id do WhatsApp (5511...@c.us / @lid / -group) → [contato]
 * - Data com ano antigo (antes do ano passado), típica de nascimento: 12/03/2001 → [data]
 *   Datas do dia a dia (12/03, 12/03/2027) continuam, porque a dúvida pode ser sobre elas.
 */
const EMAIL = /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}.-]+\.[\p{L}]{2,}/gu;
const WA_ID = /\b\d{6,20}(?:-\d{6,20})?(?:@c\.us|@s\.whatsapp\.net|@lid|@g\.us|-group)\b/g;
const PHONE = /(?<![\p{L}\p{N}])\+?\(?\d{1,4}\)?(?:[\s.-]?\(?\d{2,5}\)?){2,5}(?![\p{L}\p{N}])/gu;
const FULL_DATE = /\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})\b/g;

function looksLikePhone(match: string): boolean {
  const digits = match.replace(/\D/g, "");
  if (digits.length < 8 || digits.length > 15) return false;
  // Valor em dinheiro (2.290.000) ou hora (08:00) não é telefone.
  if (/^\d{1,3}(\.\d{3})+$/.test(match.trim())) return false;
  return true;
}

export function stripPersonalData(text: string, now: Date = new Date()): string {
  const lastYear = now.getUTCFullYear() - 1;
  return text
    .replace(EMAIL, "[e-mail]")
    .replace(WA_ID, "[contato]")
    .replace(FULL_DATE, (m, _d, _mo, y: string) => {
      const year = y.length === 2 ? 2000 + Number(y) : Number(y);
      // Ano de 2 dígitos maior que o atual é do século passado (nascimento).
      const full = y.length === 2 && year > now.getUTCFullYear() ? year - 100 : year;
      return full < lastYear ? "[data]" : m;
    })
    .replace(PHONE, (m) => (looksLikePhone(m) ? "[telefone]" : m));
}
