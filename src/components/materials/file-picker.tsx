"use client";

import { useRef, useState } from "react";
import { FileUp, Loader2, Paperclip, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { formatBytes, safeFileName } from "@/lib/materials";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

const EXT_MIME: Record<string, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  txt: "text/plain",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ppt: "application/vnd.ms-powerpoint",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};

/** Alguns celulares mandam o arquivo sem tipo: deduz pela extensão. */
function mimeOf(file: File): string {
  if (file.type) return file.type;
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  return EXT_MIME[ext] ?? "application/octet-stream";
}

type Uploaded = { path: string; name: string; size: number; mime: string };

/**
 * Um arquivo (PDF, Word, slides, foto...). Sobe direto do navegador para o Storage, na
 * pasta indicada (o RLS confere), e devolve o caminho em campos escondidos:
 * file_path, file_name, file_size e mime_type.
 */
export function FilePicker({
  bucket,
  folder,
  accept,
  mimeTypes,
  maxBytes,
  label = "Arquivo",
  hint,
  current,
  onChange,
}: {
  bucket: "materials" | "atas";
  folder: string;
  accept: string;
  mimeTypes: readonly string[];
  maxBytes: number;
  label?: string;
  hint?: string;
  /** Arquivo já salvo (edição da ata): mostra o nome e permite remover. */
  current?: { name: string; path?: string | null } | null;
  onChange?: (hasFile: boolean) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<Uploaded | null>(null);
  const [removed, setRemoved] = useState(false);
  const [status, setStatus] = useState<{ kind: "idle" | "uploading" | "error"; message?: string; name?: string }>({ kind: "idle" });

  // Depois de salvar, o arquivo enviado vira o "atual": some do estado local para não ser
  // reenviado nem apagado do Storage por engano ao clicar em remover.
  const currentPath = current?.path ?? null;
  const [seenPath, setSeenPath] = useState(currentPath);
  if (seenPath !== currentPath) {
    setSeenPath(currentPath);
    if (file && file.path === currentPath) setFile(null);
    setRemoved(false);
  }

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = e.target.files?.[0];
    e.target.value = "";
    if (!picked) return;
    const mime = mimeOf(picked);
    if (!mimeTypes.includes(mime)) {
      setStatus({ kind: "error", message: "Esse tipo de arquivo não é aceito. Envie PDF, Word, PowerPoint, Excel, texto ou foto." });
      return;
    }
    if (picked.size > maxBytes) {
      setStatus({ kind: "error", message: `Arquivo grande demais (${formatBytes(picked.size)}). O limite é ${formatBytes(maxBytes)}.` });
      return;
    }
    setStatus({ kind: "uploading", name: picked.name });
    const path = `${folder}/${crypto.randomUUID().slice(0, 8)}-${safeFileName(picked.name)}`;
    const { error } = await createClient().storage.from(bucket).upload(path, picked, { contentType: mime });
    if (error) {
      setStatus({ kind: "error", message: "Não deu para enviar o arquivo. Confira a conexão e tente de novo." });
      return;
    }
    // Troca de arquivo antes de salvar: apaga o que subiu antes (não fica órfão).
    if (file) void createClient().storage.from(bucket).remove([file.path]);
    setFile({ path, name: picked.name.slice(0, 200), size: picked.size, mime });
    setStatus({ kind: "idle" });
    onChange?.(true);
  }

  function clear() {
    if (file) void createClient().storage.from(bucket).remove([file.path]);
    setFile(null);
    if (current) setRemoved(true);
    onChange?.(false);
  }

  const shown = file ?? (current && !removed ? { name: current.name, size: null } : null);

  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-semibold">{label}</span>
      {file ? (
        <>
          <input type="hidden" name="file_path" value={file.path} />
          <input type="hidden" name="file_name" value={file.name} />
          <input type="hidden" name="file_size" value={file.size} />
          <input type="hidden" name="mime_type" value={file.mime} />
        </>
      ) : null}
      {removed && !file ? <input type="hidden" name="remove_file" value="on" /> : null}

      {shown ? (
        <div className="bg-secondary/60 flex items-center gap-3 rounded-xl px-3.5 py-2.5">
          <Paperclip className="text-primary size-4 shrink-0" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold">{shown.name}</span>
            {shown.size != null ? <span className="text-muted-foreground text-xs tabular-nums">{formatBytes(shown.size)}</span> : null}
          </span>
          <Button type="button" size="icon" variant="ghost" onClick={clear} aria-label="Remover arquivo">
            <X aria-hidden />
          </Button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={status.kind === "uploading"}
          className={cn(
            "bg-card hover:bg-accent focus-visible:ring-ring/40 flex min-h-14 items-center gap-3 rounded-xl border px-3.5 py-3 text-left transition-colors outline-none focus-visible:ring-[3px] disabled:opacity-70",
          )}
        >
          <span className="bg-brand-soft text-primary grid size-10 shrink-0 place-items-center rounded-xl">
            {status.kind === "uploading" ? (
              <Loader2 className="size-5 animate-spin motion-reduce:animate-none" aria-hidden />
            ) : (
              <FileUp className="size-5" aria-hidden />
            )}
          </span>
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold">
              {status.kind === "uploading" ? `Enviando ${status.name}…` : "Escolher arquivo"}
            </span>
            {hint ? <span className="text-muted-foreground block text-xs">{hint}</span> : null}
          </span>
        </button>
      )}
      <input ref={inputRef} type="file" accept={accept} className="sr-only" tabIndex={-1} aria-hidden onChange={onFile} />
      {status.kind === "error" ? (
        <p role="alert" className="text-destructive text-sm font-medium">
          {status.message}
        </p>
      ) : null}
    </div>
  );
}
