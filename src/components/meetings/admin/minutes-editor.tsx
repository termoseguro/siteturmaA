"use client";

import { startTransition, useEffect, useRef, type FormEvent } from "react";
import { EyeOff, Send } from "lucide-react";

import { useIdempotentAction } from "@/components/admin/use-idempotent-action";
import { Field } from "@/components/forms/field";
import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { FilePicker } from "@/components/materials/file-picker";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { MINUTES_ACCEPT, MINUTES_MAX_BYTES, MINUTES_MIME_TYPES } from "@/lib/materials";
import { toast } from "@/lib/toast";
import { saveMinutes } from "@/server/actions/meetings";

export type MinutesDraft = {
  body: string;
  attendees_count: number | null;
  file_name: string | null;
  file_path: string | null;
  published_at: string | null;
};

/**
 * Ata: texto livre, presentes, o que ficou decidido em cada item e (opcional) o arquivo
 * assinado. Rascunho fica só com a representação; publicar mostra para a turma.
 */
export function MinutesEditor({
  meetingId,
  minutes,
  items,
}: {
  meetingId: string;
  minutes: MinutesDraft | null;
  items: { id: string; title: string; outcome: string | null }[];
}) {
  const [state, action, pending] = useIdempotentAction(saveMinutes);
  const err = state.fieldErrors ?? {};
  const handled = useRef(state);
  const published = Boolean(minutes?.published_at);

  useEffect(() => {
    if (!state.ok || handled.current === state) return;
    handled.current = state;
    toast.success(state.message ?? "Salvo.");
  }, [state]);

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const submitter = (e.nativeEvent as SubmitEvent).submitter;
    const formData = new FormData(e.currentTarget, submitter);
    startTransition(() => action(formData));
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5">
      <input type="hidden" name="meeting_id" value={meetingId} />
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-lg font-bold tracking-[-0.02em]">Ata</h2>
        {published ? <Badge variant="success">Publicada</Badge> : minutes ? <Badge variant="muted">Rascunho</Badge> : null}
      </div>

      {items.length > 0 ? (
        <fieldset className="flex flex-col gap-3">
          <legend className="mb-1 text-sm font-semibold">O que ficou decidido em cada item</legend>
          {items.map((i, n) => (
            <Field key={i.id} id={`outcome-${i.id}`} label={`${n + 1}. ${i.title}`} optional>
              <Textarea
                id={`outcome-${i.id}`}
                name={`outcome_${i.id}`}
                rows={2}
                maxLength={2000}
                defaultValue={i.outcome ?? ""}
                placeholder="Decisão, encaminhamento ou responsável"
              />
            </Field>
          ))}
        </fieldset>
      ) : null}

      <Field id="minutes-body" label="Registro da reunião" optional error={err.body} hint="Quebras de linha e links são mantidos.">
        <Textarea
          id="minutes-body"
          name="body"
          rows={8}
          maxLength={20000}
          defaultValue={minutes?.body ?? ""}
          placeholder="Abertura, falas importantes, votações, próximos passos..."
        />
      </Field>

      <Field id="minutes-attendees" label="Quantas pessoas estavam presentes" optional error={err.attendees_count}>
        <Input
          id="minutes-attendees"
          name="attendees_count"
          type="number"
          inputMode="numeric"
          min={0}
          max={1000}
          defaultValue={minutes?.attendees_count ?? ""}
          className="w-32"
        />
      </Field>

      <FilePicker
        bucket="atas"
        folder={meetingId}
        accept={MINUTES_ACCEPT}
        mimeTypes={MINUTES_MIME_TYPES}
        maxBytes={MINUTES_MAX_BYTES}
        label="Ata assinada (opcional)"
        hint="PDF ou foto, até 15 MB"
        current={minutes?.file_path ? { name: minutes.file_name ?? "ata", path: minutes.file_path } : null}
      />

      <FormMessage state={state.ok ? {} : state} />
      <div className="flex flex-wrap gap-2">
        <SubmitButton name="intent" value="publish" variant="brand" pending={pending} pendingText="Salvando…">
          <Send aria-hidden /> {published ? "Salvar e manter publicada" : "Publicar para a turma"}
        </SubmitButton>
        {published ? (
          <SubmitButton name="intent" value="unpublish" variant="ghost" pending={pending}>
            <EyeOff aria-hidden /> Despublicar
          </SubmitButton>
        ) : (
          <SubmitButton name="intent" value="draft" variant="outline" pending={pending}>
            Salvar rascunho
          </SubmitButton>
        )}
      </div>
    </form>
  );
}
