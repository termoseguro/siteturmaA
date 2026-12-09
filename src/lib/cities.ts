/** Cidades onde a turma costuma morar (fronteira). Guardado em profiles.city. */
export const CITIES = [
  { value: "ciudad_del_este", label: "Ciudad del Este 🇵🇾" },
  { value: "foz_do_iguacu", label: "Foz do Iguaçu 🇧🇷" },
  { value: "presidente_franco", label: "Presidente Franco 🇵🇾" },
  { value: "hernandarias", label: "Hernandarias 🇵🇾" },
  { value: "minga_guazu", label: "Minga Guazú 🇵🇾" },
  { value: "outra", label: "Outra cidade" },
] as const;

export type City = (typeof CITIES)[number]["value"];

/** Quem mora aqui atravessa a ponte e pode querer dividir carona. */
export const BRIDGE_CITY: City = "foz_do_iguacu";

export function cityLabel(value: string | null | undefined): string {
  return CITIES.find((c) => c.value === value)?.label ?? "";
}
