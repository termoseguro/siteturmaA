"use client";

import { startTransition, useEffect, useRef, useState, type FormEvent } from "react";
import { Plus } from "lucide-react";

import { useIdempotentAction } from "@/components/admin/use-idempotent-action";
import { CheckboxField } from "@/components/forms/checkbox-field";
import { Field } from "@/components/forms/field";
import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { MEETING_KIND_LABEL, MEETING_KINDS } from "@/lib/meetings";
import { toast } from "@/lib/toast";
import { saveMeeting } from "@/server/actions/meetings";

export type EditableMeeting = {
  id: string;
  kind: string;
  title: string;
  description: string | null;
  location: string | null;
  date: string; // AAAA-MM-DD no fuso da turma
  time: string; // HH:MM
  suggestions_open: boolean;
  in_calendar: boolean;
};

export function MeetingForm({ meeting, onDone }: { meeting?: EditableMeeting; onDone?: () => void }) {
  const [state, action, pending] = useIdempotentAction(saveMeeting);
  const err = state.fieldErrors ?? {};
  const p = meeting?.id ?? "nova";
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
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      {meeting ? <input type="hidden" name="id" value={meeting.id} /> : null}
      <Field id={`${p}-kind`} label="Tipo">
        <NativeSelect id={`${p}-kind`} name="kind" defaultValue={meeting?.kind ?? "assembleia"}>
          {MEETING_KINDS.map((k) => (
            <option key={k} value={k}>
              {MEETING_KIND_LABEL[k]}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <Field id={`${p}-title`} label="Título" error={err.title}>
        <Input id={`${p}-title`} name="title" defaultValue={meeting?.title} maxLength={120} required placeholder="Ex.: Assembleia de início de semestre" />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field id={`${p}-date`} label="Data" error={err.date}>
          <Input id={`${p}-date`} name="date" type="date" defaultValue={meeting?.date} required />
        </Field>
        <Field id={`${p}-time`} label="Horário" error={err.time}>
          <Input id={`${p}-time`} name="time" type="time" defaultValue={meeting?.time ?? "19:00"} required />
        </Field>
      </div>
      <Field id={`${p}-location`} label="Local" optional error={err.location}>
        <Input id={`${p}-location`} name="location" defaultValue={meeting?.location ?? ""} maxLength={200} placeholder="Sala 12, auditório ou link do Meet" />
      </Field>
      <Field id={`${p}-description`} label="Descrição" optional error={err.description}>
        <Textarea id={`${p}-description`} name="description" rows={3} maxLength={2000} defaultValue={meeting?.description ?? ""} placeholder="Objetivo da reunião, quem deve ir" />
      </Field>
      <CheckboxField
        id={`${p}-suggestions`}
        name="suggestions_open"
        defaultChecked={meeting ? meeting.suggestions_open : true}
        label="Aceitar sugestões de pauta"
        description="Alunos sugerem assuntos e apoiam até o horário da reunião."
      />
      <CheckboxField
        id={`${p}-calendar`}
        name="add_to_calendar"
        defaultChecked={meeting ? meeting.in_calendar : true}
        label="Mostrar na agenda da turma"
        description="Entra no calendário e no .ics de quem assina."
      />
      <FormMessage state={state.ok ? {} : state} />
      <SubmitButton pending={pending} pendingText="Salvando…" className="self-start">
        {meeting ? "Salvar" : "Criar reunião"}
      </SubmitButton>
    </form>
  );
}

export function NewMeeting() {
  const [open, setOpen] = useState(false);
  if (!open)
    return (
      <Button onClick={() => setOpen(true)}>
        <Plus aria-hidden /> Nova reunião
      </Button>
    );
  return (
    <div className="surface squircle flex flex-col gap-3 rounded-2xl p-5 sm:w-96">
      <div className="flex items-start justify-between gap-2">
        <p className="font-bold">Nova reunião</p>
        <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>
          Fechar
        </Button>
      </div>
      <MeetingForm />
    </div>
  );
}
