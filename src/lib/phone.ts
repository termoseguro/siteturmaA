/**
 * Normaliza telefone brasileiro para E.164 (+5511999999999).
 * Aceita "(11) 99999-9999", "11999999999", "+55 11 99999-9999"...
 * Retorna null se não parecer um celular/fixo válido.
 */
export function toE164BR(input: string): string | null {
  const digits = input.replace(/\D/g, "");
  let national = digits;
  if (digits.length >= 12 && digits.startsWith("55")) national = digits.slice(2);
  if (national.length !== 10 && national.length !== 11) return null;
  if (national.startsWith("0")) return null;
  if (national.length === 11 && national[2] !== "9") return null; // celular começa com 9
  return `+55${national}`;
}

/** Formata +5511999999999 → (11) 99999-9999 para exibição. */
export function formatPhoneBR(e164: string | null | undefined): string {
  if (!e164) return "";
  const n = e164.replace(/^\+55/, "");
  if (n.length === 11) return `(${n.slice(0, 2)}) ${n.slice(2, 7)}-${n.slice(7)}`;
  if (n.length === 10) return `(${n.slice(0, 2)}) ${n.slice(2, 6)}-${n.slice(6)}`;
  return e164;
}

/** Link wa.me (só dígitos). */
export function whatsappLink(e164: string): string {
  return `https://wa.me/${e164.replace(/\D/g, "")}`;
}
