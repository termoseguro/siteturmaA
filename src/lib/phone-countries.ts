import type { CountryCode } from "libphonenumber-js";

// Sem a biblioteca de validação: pode ser importado no navegador sem pesar o bundle.

/** Países mais comuns na turma (fronteira Brasil–Paraguai–Argentina). */
export const PHONE_COUNTRIES = [
  { code: "BR", dial: "+55", flag: "🇧🇷", name: "Brasil", placeholder: "(45) 99999-9999" },
  { code: "PY", dial: "+595", flag: "🇵🇾", name: "Paraguai", placeholder: "0981 123456" },
  { code: "AR", dial: "+54", flag: "🇦🇷", name: "Argentina", placeholder: "9 11 2345-6789" },
] as const satisfies ReadonlyArray<{ code: CountryCode; dial: string; flag: string; name: string; placeholder: string }>;

export type PhoneCountry = (typeof PHONE_COUNTRIES)[number]["code"];

export function isPhoneCountry(v: unknown): v is PhoneCountry {
  return PHONE_COUNTRIES.some((c) => c.code === v);
}
