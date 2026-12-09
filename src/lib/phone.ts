import { parsePhoneNumberFromString } from "libphonenumber-js/max";

import { PHONE_COUNTRIES, type PhoneCountry } from "./phone-countries";

export { PHONE_COUNTRIES, isPhoneCountry, type PhoneCountry } from "./phone-countries";

/**
 * Normaliza um celular para E.164 (+5545999999999, +595981123456...).
 * Se o número começar com "+", o país vem dele; senão, usa o país escolhido.
 * Retorna null se não for um celular válido (o bot do WhatsApp precisa de celular).
 */
export function toE164(input: string, country: PhoneCountry): string | null {
  const raw = input.trim();
  if (!raw) return null;
  const parsed = parsePhoneNumberFromString(raw, raw.startsWith("+") ? undefined : country);
  if (!parsed?.isValid()) return null;
  const type = parsed.getType();
  if (type && type !== "MOBILE" && type !== "FIXED_LINE_OR_MOBILE") return null;
  return parsed.number;
}

/** Formata para exibição: Brasil no formato nacional, outros países no internacional. */
export function formatPhone(e164: string | null | undefined): string {
  if (!e164) return "";
  const parsed = parsePhoneNumberFromString(e164);
  if (!parsed) return e164;
  return parsed.country === "BR" ? parsed.formatNational() : parsed.formatInternational();
}

/** Bandeira do país do número, para mostrar ao lado do telefone. */
export function phoneFlag(e164: string | null | undefined): string {
  const country = e164 ? parsePhoneNumberFromString(e164)?.country : undefined;
  return PHONE_COUNTRIES.find((c) => c.code === country)?.flag ?? "🌐";
}

/** Link wa.me (só dígitos, com código do país). */
export function whatsappLink(e164: string): string {
  return `https://wa.me/${e164.replace(/\D/g, "")}`;
}
