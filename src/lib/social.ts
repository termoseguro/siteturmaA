import type { Tables } from "@/types/database";

export const LANGUAGES = ["pt", "es", "gn", "en", "fr", "it", "de"] as const;
export type Language = (typeof LANGUAGES)[number];
export const LANGUAGE_LABEL: Record<Language, string> = {
  pt: "Português",
  es: "Espanhol",
  gn: "Guarani",
  en: "Inglês",
  fr: "Francês",
  it: "Italiano",
  de: "Alemão",
};

export const TAG_LIMITS = { can_help: 8, needs_help: 8, interests: 10 } as const;
export const TAG_MAX_LENGTH = 30;

/** Limpa uma lista de etiquetas: sem vazios, sem repetidas (ignora maiúsculas), até o limite. */
export function cleanTags(values: string[], limit: number): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of values) {
    const v = raw.replace(/\s+/g, " ").trim().slice(0, TAG_MAX_LENGTH);
    const key = v.toLocaleLowerCase("pt-BR");
    if (!v || seen.has(key)) continue;
    seen.add(key);
    out.push(v);
    if (out.length >= limit) break;
  }
  return out;
}

/** "@rafa.rios" / "instagram.com/rafa.rios/" → "rafa.rios". */
export function cleanInstagram(raw: string): string {
  return raw
    .trim()
    .replace(/^https?:\/\/(www\.)?instagram\.com\//i, "")
    .replace(/^@/, "")
    .replace(/[/?#].*$/, "");
}

type ProfileLike = Pick<
  Tables<"profiles">,
  "avatar_path" | "display_name" | "bio" | "city" | "hometown" | "languages" | "can_help" | "interests" | "instagram"
>;

/** Itens do "perfil completo", na ordem em que sugerimos preencher. */
export function profileChecklist(p: ProfileLike) {
  return [
    { key: "avatar", label: "Foto", done: Boolean(p.avatar_path) },
    { key: "bio", label: "Uma frase sobre você", done: Boolean(p.bio?.trim()) },
    { key: "can_help", label: "Com o que você pode ajudar", done: p.can_help.length > 0 },
    { key: "interests", label: "Hobbies e interesses", done: p.interests.length > 0 },
    { key: "hometown", label: "De onde você é", done: Boolean(p.hometown?.trim()) },
    { key: "languages", label: "Idiomas que fala", done: p.languages.length > 0 },
    { key: "display_name", label: "Como a turma te chama", done: Boolean(p.display_name?.trim()) },
    { key: "city", label: "Cidade onde mora", done: Boolean(p.city) },
  ];
}

/**
 * `needsGroup`: os grupos práticos do semestre já existem e o aluno ainda não escolheu o seu.
 * Aí "Grupo prático" entra como primeiro item pendente (ele se escolhe em Editar perfil).
 */
export function profileCompletion(p: ProfileLike, opts: { needsGroup?: boolean } = {}): { percent: number; missing: string[] } {
  const items = profileChecklist(p);
  if (opts.needsGroup) items.unshift({ key: "practical_group", label: "Grupo prático", done: false });
  const done = items.filter((i) => i.done).length;
  return { percent: Math.round((done / items.length) * 100), missing: items.filter((i) => !i.done).map((i) => i.label) };
}
