// Álbum de fotos da turma: limites e formatação (servidor e navegador).

/** Maior lado da foto guardada (boa para tela cheia, leve no 4G). */
export const PHOTO_MAX_SIDE = 2048;
/** Maior lado da miniatura da grade. */
export const THUMB_MAX_SIDE = 640;
/** 10 MB, igual ao limite do bucket 'photos'. */
export const PHOTO_MAX_BYTES = 10 * 1024 * 1024;
/** Fotos por envio (o aluno também tem limite de 60 por dia no banco). */
export const PHOTOS_PER_BATCH = 60;

export const PHOTO_STATUS_LABEL: Record<string, string> = {
  pendente: "Em revisão",
  publicado: "Publicada",
  recusado: "Recusada",
};

const longDate = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" });
const shortDate = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" });

function utc(ymd: string) {
  const [y, m, d] = ymd.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

/** "2026-12-13" → "13 de dezembro de 2026". */
export function albumDate(ymd: string): string {
  return longDate.format(utc(ymd));
}

/** "2026-12-13" → "13 dez. 2026" (sem o "de"). */
export function albumDateShort(ymd: string): string {
  return shortDate.format(utc(ymd)).replace(/ de /g, " ");
}

/** "1 foto" / "12 fotos". */
export function photoCount(n: number): string {
  return n === 1 ? "1 foto" : `${n} fotos`;
}
