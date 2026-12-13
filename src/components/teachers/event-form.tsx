"use client";

import { startTransition, type FormEvent } from "react";

import { useIdempotentAction } from "@/components/admin/use-idempotent-action";
import { Field } from "@/components/forms/field";
import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { EVENT_KIND_LABEL } from "@/lib/calendar/kinds";
import { TEACHER_EVENT_KINDS } from "@/lib/teachers";
import { saveTeacherEvent } from "@/server/actions/teachers";

export type EventDefaults = {
  id: string;
  subject_id: string;
  kind: (typeof TEACHER_EVENT_KINDS)[number];
  title: string;
  date: string;
  time: string;
  location: string;
  description: string;
};

export function TeacherEventForm({
  subjects,
  defaults,
  isNew,
}: {
  subjects: { id: string; name: string }[];
  defaults: EventDefaults;
  isNew: boolean;
}) {
  const [state, action, pending] = useIdempotentAction(saveTeacherEvent);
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

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 text-sm font-semibold">O que é</legend>
        <div className="flex flex-wrap gap-2">
          {TEACHER_EVENT_KINDS.map((k) => (
            <label key={k} className="relative inline-flex min-h-11 cursor-pointer items-center">
              <input
                type="radio"
                name="kind"
                value={k}
                defaultChecked={defaults.kind === k}
                className="peer absolute inset-0 size-full cursor-pointer appearance-none rounded-full outline-none"
              />
              <span className="border-input bg-card peer-checked:bg-primary peer-checked:text-primary-foreground peer-checked:border-primary peer-focus-visible:ring-ring/40 pointer-events-none rounded-full border px-4 py-2 text-sm font-semibold transition-colors peer-focus-visible:ring-[3px]">
                {EVENT_KIND_LABEL[k]}
              </span>
            </label>
          ))}
        </div>
        {err.kind ? <p className="text-destructive text-xs font-medium">{err.kind}</p> : null}
      </fieldset>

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
      <Field id="title" label="Título" hint="Ex.: Prova 1, Entrega do relatório de anatomia" error={err.title}>
        <Input id="title" name="title" required maxLength={120} defaultValue={defaults.title} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field id="date" label="Dia" error={err.date}>
          <Input id="date" name="date" type="date" required defaultValue={defaults.date} />
        </Field>
        <Field id="time" label="Horário" optional hint="Vazio = o dia todo" error={err.time}>
          <Input id="time" name="time" type="time" defaultValue={defaults.time} />
        </Field>
      </div>
      <Field id="location" label="Local" optional error={err.location}>
        <Input id="location" name="location" maxLength={120} defaultValue={defaults.location} placeholder="Ex.: Sala 12" />
      </Field>
      <Field id="description" label="Detalhes" optional hint="Conteúdo da prova, formato da entrega..." error={err.description}>
        <Textarea id="description" name="description" rows={4} maxLength={2000} defaultValue={defaults.description} />
      </Field>

      <FormMessage state={state} />
      <SubmitButton variant="brand" size="lg" className="h-14 w-full text-base" pending={pending} pendingText="Salvando...">
        {isNew ? "Salvar no calendário" : "Salvar alteração"}
      </SubmitButton>
    </form>
  );
}
