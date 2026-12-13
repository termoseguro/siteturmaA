"use client";

import { startTransition, useEffect, useRef, useState, type FormEvent } from "react";
import { FileUp, Link2, Plus } from "lucide-react";

import { useIdempotentAction } from "@/components/admin/use-idempotent-action";
import { Field } from "@/components/forms/field";
import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { FilePicker } from "@/components/materials/file-picker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/lib/toast";
import {
  MATERIAL_ACCEPT,
  MATERIAL_KIND_LABEL,
  MATERIAL_KINDS,
  MATERIAL_MAX_BYTES,
  MATERIAL_MIME_TYPES,
} from "@/lib/materials";
import { cn } from "@/lib/utils";
import { saveMaterial } from "@/server/actions/materials";

export type SubjectOption = { id: string; name: string };
export type EditableMaterial = {
  id: string;
  subject_id: string | null;
  kind: string;
  title: string;
  description: string | null;
  url: string | null;
  file_name: string | null;
};

/**
 * Enviar (ou, na representação, editar) um material: arquivo OU link.
 * Sem `material` = novo. Na edição o arquivo não muda (para trocar, exclua e envie de novo).
 */
export function MaterialForm({
  userId,
  semesterId,
  subjects,
  material,
  defaultSubjectId,
  staff,
  onDone,
}: {
  userId: string;
  semesterId: string;
  subjects: SubjectOption[];
  material?: EditableMaterial;
  defaultSubjectId?: string | null;
  staff?: boolean;
  onDone?: () => void;
}) {
  const [state, action, pending] = useIdempotentAction(saveMaterial);
  const [mode, setMode] = useState<"file" | "link">(material?.url ? "link" : "file");
  const [formKey, setFormKey] = useState(0);
  const err = state.fieldErrors ?? {};
  const prefix = material?.id ?? "novo";
  const isEdit = Boolean(material);

  // Envio novo deu certo: remonta o formulário (limpa campos e o arquivo escolhido).
  const [seen, setSeen] = useState(state);
  if (seen !== state) {
    setSeen(state);
    if (state.ok && !isEdit) setFormKey((k) => k + 1);
  }
  const handled = useRef(state);
  useEffect(() => {
    if (!state.ok || handled.current === state) return;
    handled.current = state;
    toast.success(state.message ?? "Salvo.");
    onDone?.();
  }, [state, onDone]);

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(() => action(formData));
  }

  return (
    <form key={formKey} onSubmit={onSubmit} className="flex flex-col gap-4">
      {material ? <input type="hidden" name="id" value={material.id} /> : null}
      <input type="hidden" name="semester_id" value={semesterId} />

      {!isEdit ? (
        <div role="radiogroup" aria-label="Arquivo ou link" className="bg-muted grid grid-cols-2 gap-1 rounded-2xl p-1">
          {(
            [
              { key: "file", label: "Arquivo", icon: FileUp },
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
      ) : null}

      {!isEdit && mode === "file" ? (
        <FilePicker
          bucket="materials"
          folder={userId}
          accept={MATERIAL_ACCEPT}
          mimeTypes={MATERIAL_MIME_TYPES}
          maxBytes={MATERIAL_MAX_BYTES}
          hint="PDF, Word, PowerPoint, Excel ou foto, até 25 MB"
        />
      ) : null}
      {mode === "link" || (isEdit && material?.url) ? (
        <Field id={`${prefix}-url`} label="Link" error={err.url} hint="Google Drive, YouTube, site do professor...">
          <Input id={`${prefix}-url`} name="url" type="url" inputMode="url" defaultValue={material?.url ?? ""} placeholder="https://" required />
        </Field>
      ) : null}
      {isEdit && material?.file_name ? (
        <p className="text-muted-foreground text-sm">Arquivo: {material.file_name}</p>
      ) : null}
      {err.url && mode === "file" && !isEdit ? <p className="text-destructive text-sm font-medium">{err.url}</p> : null}

      <Field id={`${prefix}-title`} label="Título" error={err.title}>
        <Input id={`${prefix}-title`} name="title" defaultValue={material?.title} maxLength={140} required placeholder="Ex.: Resumo de Anatomia, P1" />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id={`${prefix}-subject`} label="Matéria">
          <NativeSelect id={`${prefix}-subject`} name="subject_id" defaultValue={material?.subject_id ?? defaultSubjectId ?? ""}>
            <option value="">Geral (várias matérias)</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field id={`${prefix}-kind`} label="Tipo">
          <NativeSelect id={`${prefix}-kind`} name="kind" defaultValue={material?.kind ?? "resumo"}>
            {MATERIAL_KINDS.map((k) => (
              <option key={k} value={k}>
                {MATERIAL_KIND_LABEL[k]}
              </option>
            ))}
          </NativeSelect>
        </Field>
      </div>
      <Field id={`${prefix}-description`} label="Descrição" optional error={err.description}>
        <Textarea
          id={`${prefix}-description`}
          name="description"
          rows={2}
          maxLength={1000}
          defaultValue={material?.description ?? ""}
          placeholder="O que tem dentro, de qual professor, para qual prova"
        />
      </Field>
      {!isEdit && !staff ? (
        <p className="text-muted-foreground text-xs text-pretty">
          Compartilhe só o que é seu ou que o professor liberou. A representação revisa antes de aparecer para a turma.
        </p>
      ) : null}
      <FormMessage state={state.ok ? {} : state} />
      <SubmitButton pending={pending} pendingText="Salvando…" variant={isEdit ? "default" : "brand"} className="self-start">
        {isEdit ? "Salvar" : staff ? "Publicar material" : "Enviar material"}
      </SubmitButton>
    </form>
  );
}

/** Botão "Compartilhar material" que abre o formulário. */
export function ShareMaterial(props: Omit<React.ComponentProps<typeof MaterialForm>, "onDone" | "material">) {
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <Button variant="outline" className="self-start" onClick={() => setOpen(true)}>
        <Plus aria-hidden /> Compartilhar material
      </Button>
    );
  }
  return (
    <div className="surface squircle flex flex-col gap-4 rounded-3xl p-5">
      <div className="flex items-start justify-between gap-2">
        <h2 className="text-lg font-bold tracking-[-0.02em]">Compartilhar material</h2>
        <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(false)}>
          Fechar
        </Button>
      </div>
      <MaterialForm {...props} />
    </div>
  );
}
