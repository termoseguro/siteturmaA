"use client";

import { startTransition, useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import { FileText, Link2, Trash2 } from "lucide-react";

import { useIdempotentAction } from "@/components/admin/use-idempotent-action";
import { FilePicker } from "@/components/common/file-picker";
import { Field } from "@/components/forms/field";
import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ATTACHMENT_ACCEPT, ATTACHMENT_MAX_BYTES, ATTACHMENT_MIME_TYPES } from "@/lib/files";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { addExamFile, deleteExamFile } from "@/server/actions/exams";

export type AdminExamFile = { id: string; title: string; meta: string; href: string };

/** Anexos da prova: lista de temas, edital, PDF da faculdade (arquivo ou link). */
export function ExamFilesEditor({ examId, files }: { examId: string; files: AdminExamFile[] }) {
  const [state, action, pending] = useIdempotentAction(addExamFile);
  const [mode, setMode] = useState<"file" | "link">("file");
  const [formKey, setFormKey] = useState(0);
  const [removing, startRemove] = useTransition();
  const err = state.fieldErrors ?? {};

  const handled = useRef(state);
  useEffect(() => {
    if (!state.ok || handled.current === state) return;
    handled.current = state;
    toast.success(state.message ?? "Anexo adicionado.");
    setFormKey((k) => k + 1);
  }, [state]);

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(() => action(formData));
  }

  function remove(id: string) {
    startRemove(async () => {
      const r = await deleteExamFile(id);
      if (r.ok) toast.success(r.message ?? "Anexo removido.");
      else toast.error(r.message ?? "Não foi possível remover.");
    });
  }

  return (
    <div className="flex flex-col gap-4">
      {files.length > 0 ? (
        <ul className="surface squircle flex flex-col overflow-hidden rounded-2xl">
          {files.map((f) => (
            <li key={f.id} className="flex items-center gap-3 px-4 py-3 not-first:border-t">
              <FileText className="text-primary size-5 shrink-0" aria-hidden />
              <a href={f.href} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1 hover:underline">
                <span className="block truncate text-sm font-semibold">{f.title}</span>
                <span className="text-muted-foreground block text-xs">{f.meta}</span>
              </a>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                disabled={removing}
                onClick={() => remove(f.id)}
                aria-label={`Remover ${f.title}`}
              >
                <Trash2 aria-hidden />
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted-foreground text-sm">Nenhum anexo ainda.</p>
      )}

      <form key={formKey} onSubmit={onSubmit} className="flex flex-col gap-4 rounded-2xl border p-4">
        <input type="hidden" name="exam_id" value={examId} />
        <div role="radiogroup" aria-label="Arquivo ou link" className="bg-muted grid grid-cols-2 gap-1 rounded-2xl p-1">
          {(
            [
              { key: "file", label: "Arquivo", icon: FileText },
              { key: "link", label: "Link", icon: Link2 },
            ] as const
          ).map((o) => (
            <button
              key={o.key}
              type="button"
              role="radio"
              aria-checked={mode === o.key}
              onClick={() => setMode(o.key)}
              className={cn(
                "focus-visible:ring-ring/40 flex min-h-10 items-center justify-center gap-1.5 rounded-xl text-sm font-semibold transition-colors outline-none focus-visible:ring-[3px] [&_svg]:size-4",
                mode === o.key ? "bg-card text-foreground shadow-card" : "text-muted-foreground hover:text-foreground",
              )}
            >
              <o.icon aria-hidden /> {o.label}
            </button>
          ))}
        </div>
        {mode === "file" ? (
          <FilePicker
            bucket="provas"
            folder={examId}
            accept={ATTACHMENT_ACCEPT}
            mimeTypes={ATTACHMENT_MIME_TYPES}
            maxBytes={ATTACHMENT_MAX_BYTES}
            hint="PDF, Word, PowerPoint, Excel ou foto, até 25 MB"
          />
        ) : (
          <Field id="file-url" label="Link" error={err.url} hint="Ex.: o PDF da faculdade no Google Drive">
            <Input id="file-url" name="url" type="url" inputMode="url" placeholder="https://" required />
          </Field>
        )}
        {err.url && mode === "file" ? <p className="text-destructive text-sm font-medium">{err.url}</p> : null}
        <Field id="file-title" label="Nome do anexo" error={err.title}>
          <Input id="file-title" name="title" maxLength={140} required placeholder="Ex.: Lista de temas da P1" />
        </Field>
        <FormMessage state={state.ok ? {} : state} />
        <SubmitButton pending={pending} pendingText="Anexando…" variant="outline" className="self-start">
          Adicionar anexo
        </SubmitButton>
      </form>
    </div>
  );
}
