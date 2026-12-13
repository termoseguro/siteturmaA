"use client";

import { startTransition, type FormEvent } from "react";

import { useIdempotentAction } from "@/components/admin/use-idempotent-action";
import { CheckboxField } from "@/components/forms/checkbox-field";
import { Field } from "@/components/forms/field";
import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { saveTeacherNote } from "@/server/actions/teachers";

export type NoteDefaults = {
  id: string;
  subject_id: string;
  title: string;
  body: string;
  is_urgent: boolean;
};

/** Recado do professor: matéria, título e texto. O resto (público, envio) já vem resolvido. */
export function NoteForm({
  subjects,
  defaults,
  isNew,
}: {
  subjects: { id: string; name: string }[];
  defaults: NoteDefaults;
  isNew: boolean;
}) {
  const [state, action, pending] = useIdempotentAction(saveTeacherNote);
  const err = state.fieldErrors ?? {};

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending) return;
    const fd = new FormData(e.currentTarget);
    startTransition(() => action(fd));
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5">
      <input type="hidden" name="id" value={defaults.id} />
      <Field id="subject_id" label="Matéria" error={err.subject_id}>
        <NativeSelect id="subject_id" name="subject_id" defaultValue={defaults.subject_id} required>
          {subjects.length > 1 && !defaults.subject_id ? <option value="">Escolha a matéria</option> : null}
          {subjects.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <Field id="title" label="Assunto" hint="Uma frase curta. Ex.: Aula de quinta será no laboratório 2" error={err.title}>
        <Input id="title" name="title" required maxLength={140} defaultValue={defaults.title} />
      </Field>
      <Field id="body" label="Recado" error={err.body}>
        <Textarea id="body" name="body" required rows={7} maxLength={4000} defaultValue={defaults.body} />
      </Field>

      <div className="surface squircle flex flex-col gap-1 rounded-2xl px-4 py-2">
        <CheckboxField
          id="is_urgent"
          name="is_urgent"
          defaultChecked={defaults.is_urgent}
          label="É urgente"
          description="Aparece em vermelho e passa na frente da fila do WhatsApp."
        />
        {isNew ? (
          <CheckboxField
            id="send_whatsapp"
            name="send_whatsapp"
            defaultChecked
            label="Mandar também no grupo da turma"
            description="Vai pelo WhatsApp do portal, com o seu nome e a matéria."
          />
        ) : null}
      </div>

      <FormMessage state={state} />
      <SubmitButton variant="brand" size="lg" className="h-14 w-full text-base" pending={pending} pendingText="Publicando...">
        {isNew ? "Publicar recado" : "Salvar correção"}
      </SubmitButton>
      {!isNew ? (
        <p className="text-muted-foreground text-center text-xs text-pretty">
          A correção aparece no portal. Quem já recebeu no WhatsApp não recebe de novo.
        </p>
      ) : null}
    </form>
  );
}
