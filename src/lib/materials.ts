// Banco de materiais: tipos, rótulos e limites de arquivo.

export const MATERIAL_KINDS = ["resumo", "slides", "lista", "prova_antiga", "livro", "video", "outro"] as const;
export type MaterialKind = (typeof MATERIAL_KINDS)[number];

export const MATERIAL_KIND_LABEL: Record<string, string> = {
  resumo: "Resumo",
  slides: "Slides da aula",
  lista: "Lista de exercícios",
  prova_antiga: "Prova antiga",
  livro: "Livro / artigo",
  video: "Vídeo",
  outro: "Outro",
};

export const MATERIAL_STATUS_LABEL: Record<string, string> = {
  pendente: "Em revisão",
  publicado: "Publicado",
  recusado: "Recusado",
};

/** 25 MB, igual ao limite do bucket 'materials'. */
export const MATERIAL_MAX_BYTES = 25 * 1024 * 1024;
/** 15 MB, igual ao limite do bucket 'atas'. */
export const MINUTES_MAX_BYTES = 15 * 1024 * 1024;

/** Tipos aceitos pelo bucket (o Storage recusa o resto). */
export const MATERIAL_MIME_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "text/plain",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
] as const;

export const MINUTES_MIME_TYPES = ["application/pdf", "image/jpeg", "image/png", "image/webp"] as const;

/** Atributo `accept` do <input type="file">. */
export const MATERIAL_ACCEPT = ".pdf,.jpg,.jpeg,.png,.webp,.txt,.doc,.docx,.ppt,.pptx,.xls,.xlsx";
export const MINUTES_ACCEPT = ".pdf,.jpg,.jpeg,.png,.webp";

/** "PDF", "Word", "PowerPoint"... para a etiqueta do arquivo. */
export function fileTypeLabel(mime: string | null, name?: string | null): string {
  const m = mime ?? "";
  if (m === "application/pdf") return "PDF";
  if (m.startsWith("image/")) return "Imagem";
  if (m.includes("word")) return "Word";
  if (m.includes("powerpoint") || m.includes("presentation")) return "PowerPoint";
  if (m.includes("excel") || m.includes("sheet")) return "Excel";
  if (m === "text/plain") return "Texto";
  const ext = name?.split(".").pop();
  return ext ? ext.toUpperCase() : "Arquivo";
}

export function formatBytes(bytes: number | null): string {
  if (bytes == null) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace(".", ",")} MB`;
}

/** Nome de arquivo seguro para o caminho no Storage (sem acento, espaço ou barra). */
export function safeFileName(name: string): string {
  const dot = name.lastIndexOf(".");
  const base = (dot > 0 ? name.slice(0, dot) : name)
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-zA-Z0-9-_]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  const ext = dot > 0 ? name.slice(dot + 1).toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 8) : "";
  return `${base || "arquivo"}${ext ? `.${ext}` : ""}`;
}

/** Link de vídeo/drive: mostra só o domínio. */
export function urlHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}
