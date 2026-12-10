/**
 * Cores das matérias. O banco guarda só o nome do tom (subjects.color); as classes
 * abaixo apontam para os tokens --subject-* de globals.css (claro e escuro).
 * Classes escritas por extenso para o Tailwind encontrá-las.
 */

export const SUBJECT_COLORS = ["violet", "coral", "blue", "green", "pink", "amber", "teal", "slate"] as const;
export type SubjectColor = (typeof SUBJECT_COLORS)[number];

export const SUBJECT_COLOR_LABEL: Record<SubjectColor, string> = {
  violet: "Violeta",
  coral: "Coral",
  blue: "Azul",
  green: "Verde",
  pink: "Rosa",
  amber: "Âmbar",
  teal: "Petróleo",
  slate: "Grafite",
};

/** tile: bloco tingido com texto no tom. fill: preenchimento sólido (barra, amostra). */
export const SUBJECT_TONE: Record<SubjectColor, { tile: string; fill: string; text: string }> = {
  violet: { tile: "bg-subject-violet/12 text-subject-violet", fill: "bg-subject-violet", text: "text-subject-violet" },
  coral: { tile: "bg-subject-coral/12 text-subject-coral", fill: "bg-subject-coral", text: "text-subject-coral" },
  blue: { tile: "bg-subject-blue/12 text-subject-blue", fill: "bg-subject-blue", text: "text-subject-blue" },
  green: { tile: "bg-subject-green/12 text-subject-green", fill: "bg-subject-green", text: "text-subject-green" },
  pink: { tile: "bg-subject-pink/12 text-subject-pink", fill: "bg-subject-pink", text: "text-subject-pink" },
  amber: { tile: "bg-subject-amber/14 text-subject-amber", fill: "bg-subject-amber", text: "text-subject-amber" },
  teal: { tile: "bg-subject-teal/12 text-subject-teal", fill: "bg-subject-teal", text: "text-subject-teal" },
  slate: { tile: "bg-subject-slate/12 text-subject-slate", fill: "bg-subject-slate", text: "text-subject-slate" },
};

export function isSubjectColor(value: unknown): value is SubjectColor {
  return typeof value === "string" && (SUBJECT_COLORS as readonly string[]).includes(value);
}

/** Cor escolhida pelo delegado ou, se vazia, uma fixa derivada do id (estável entre telas). */
export function subjectColor(subject: { id: string; color?: string | null }): SubjectColor {
  if (isSubjectColor(subject.color)) return subject.color;
  let h = 0;
  for (let i = 0; i < subject.id.length; i++) h = (h * 31 + subject.id.charCodeAt(i)) >>> 0;
  return SUBJECT_COLORS[h % SUBJECT_COLORS.length];
}

/** "Anatomia Humana I" → "AH". */
export function subjectInitials(name: string): string {
  const words = name
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2 || /^\p{Lu}/u.test(w));
  const letters = (words.length ? words : [name]).slice(0, 2).map((w) => w.charAt(0).toUpperCase());
  return letters.join("") || "?";
}
