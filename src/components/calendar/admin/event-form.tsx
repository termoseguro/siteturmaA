"use client";

import { startTransition, useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

import { useIdempotentAction } from "@/components/admin/use-idempotent-action";
import { KindIcon } from "@/components/calendar/kind-icon";
import { Field } from "@/components/forms/field";
import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { EVENT_KIND_LABEL, EVENT_KIND_TONE, EVENT_KINDS, type EventKind } from "@/lib/calendar/kinds";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { saveEvent } from "@/server/actions/calendar";

export type EventFormValues = {
  id?: string;
  kind: EventKind;
  title: string;
  description: string;
  location: string;
  allDay: boolean;
  startDate: string;
  startTime: string;
  endDate: string;
  endTime: string;
  groupId: string;
  subjectId: string;
};

type Option = { id: string; name: string };

/** Criar/editar evento. Datas e horas são do fuso da turma (o servidor converte). */
export function EventForm({
  semesterId,
  groups,
  subjects,
  initial,
  backHref,
}: {
  semesterId: string;
  groups: Option[];
  subjects: Option[];
  initial: EventFormValues;
  backHref: string;
}) {
  const router = useRouter();
  const [state, action, pending] = useIdempotentAction(saveEvent);
  const [allDay, setAllDay] = useState(initial.allDay);
  const [kind, setKind] = useState<EventKind>(initial.kind);
  const err = state.fieldErrors ?? {};

  useEffect(() => {
    if (state.ok) {
      toast.success(state.message ?? "Evento salvo.");
      router.push(backHref);
    }
  }, [state, router, backHref]);

  // onSubmit (em vez de action=) para o React não limpar os campos quando há erro de validação.
  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(() => action(formData));
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5">
      {initial.id ? <input type="hidden" name="id" value={initial.id} /> : null}
      <input type="hidden" name="semester_id" value={semesterId} />

      <fieldset className="flex flex-col gap-2">
        <legend className="text-foreground/90 mb-2 text-sm font-semibold">Tipo</legend>
        <div className="flex flex-wrap gap-2">
          {EVENT_KINDS.map((k) => (
            <label
              key={k}
              className={cn(
                "has-[:focus-visible]:ring-ring/40 inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border px-3.5 text-sm font-semibold transition-colors has-[:focus-visible]:ring-[3px]",
                kind === k
                  ? cn(EVENT_KIND_TONE[k].tile, "border-current/25")
                  : "bg-card text-muted-foreground hover:text-foreground",
              )}
            >
              <input
                type="radio"
                name="kind"
                value={k}
                checked={kind === k}
                onChange={() => setKind(k)}
                className="sr-only"
              />
              <KindIcon kind={k} className="size-4" />
              {EVENT_KIND_LABEL[k]}
            </label>
          ))}
        </div>
        {err.kind ? <p className="text-destructive text-xs font-medium">{err.kind}</p> : null}
      </fieldset>

      <Field id="title" label="Título" error={err.title}>
        <Input
          id="title"
          name="title"
          defaultValue={initial.title}
          placeholder={kind === "prova" ? "Ex.: Anatomia I — P1" : kind === "feriado" ? "Ex.: Carnaval" : "Ex.: Relatório de Bioquímica"}
          maxLength={120}
          required
        />
      </Field>

      <label className="has-[:focus-visible]:ring-ring/40 flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-sm font-medium has-[:focus-visible]:ring-[3px]">
        Dia inteiro
        <input
          type="checkbox"
          name="all_day"
          checked={allDay}
          onChange={(e) => setAllDay(e.target.checked)}
          className="accent-primary size-5 cursor-pointer"
        />
      </label>

      <div className="grid grid-cols-2 gap-3">
        <Field id="start_date" label={allDay ? "Primeiro dia" : "Data"} error={err.start_date}>
          <Input id="start_date" name="start_date" type="date" defaultValue={initial.startDate} required />
        </Field>
        {allDay ? (
          <Field id="end_date" label="Último dia" optional error={err.end_date} hint="Para feriados ou semanas de prova">
            <Input id="end_date" name="end_date" type="date" defaultValue={initial.endDate} />
          </Field>
        ) : (
          <Field id="start_time" label="Começa às" error={err.start_time}>
            <Input id="start_time" name="start_time" type="time" defaultValue={initial.startTime} required />
          </Field>
        )}
        {!allDay ? (
          <>
            <Field id="end_time" label="Termina às" optional error={err.end_time}>
              <Input id="end_time" name="end_time" type="time" defaultValue={initial.endTime} />
            </Field>
            <Field id="end_date" label="Termina no dia" optional error={err.end_date} hint="Só se passar da meia-noite">
              <Input id="end_date" name="end_date" type="date" defaultValue={initial.endDate} />
            </Field>
          </>
        ) : null}
      </div>

      <Field id="location" label="Local" optional error={err.location}>
        <Input id="location" name="location" defaultValue={initial.location} placeholder="Ex.: Sala 204, Bloco B" maxLength={120} />
      </Field>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field
          id="practical_group_id"
          label="Para quem"
          error={err.practical_group_id}
          hint={groups.length === 0 ? "Sem grupos práticos neste semestre." : undefined}
        >
          <NativeSelect id="practical_group_id" name="practical_group_id" defaultValue={initial.groupId}>
            <option value="">Turma toda</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                Só {g.name}
              </option>
            ))}
          </NativeSelect>
        </Field>
        {subjects.length > 0 ? (
          <Field id="subject_id" label="Matéria" optional error={err.subject_id}>
            <NativeSelect id="subject_id" name="subject_id" defaultValue={initial.subjectId}>
              <option value="">Nenhuma</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </NativeSelect>
          </Field>
        ) : null}
      </div>

      <Field id="description" label="Detalhes" optional error={err.description} hint="Conteúdo da prova, o que entregar, observações.">
        <Textarea id="description" name="description" defaultValue={initial.description} maxLength={2000} rows={3} />
      </Field>

      <FormMessage state={state.ok ? {} : state} />
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="ghost" onClick={() => router.push(backHref)}>
          Voltar
        </Button>
        <SubmitButton pending={pending} pendingText="Salvando…">{initial.id ? "Salvar alterações" : "Criar evento"}</SubmitButton>
      </div>
    </form>
  );
}
