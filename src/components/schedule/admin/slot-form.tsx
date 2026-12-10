"use client";

import { startTransition, useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

import { useIdempotentAction } from "@/components/admin/use-idempotent-action";
import { Field } from "@/components/forms/field";
import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { WEEK_ORDER, WEEKDAY_SHORT } from "@/lib/schedule/rules";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { saveSlot } from "@/server/actions/subjects";

export type SlotFormValues = {
  id?: string;
  subjectId: string;
  weekday: number;
  start: string;
  end: string;
  room: string;
  notes: string;
  groupId: string;
};

type Option = { id: string; name: string };

/** Criar/editar um horário da grade. Hora no fuso da turma. */
export function SlotForm({
  semesterId,
  subjects,
  groups,
  initial,
  backHref,
}: {
  semesterId: string;
  subjects: Option[];
  groups: Option[];
  initial: SlotFormValues;
  backHref: string;
}) {
  const router = useRouter();
  const [state, action, pending] = useIdempotentAction(saveSlot);
  const [weekday, setWeekday] = useState(initial.weekday);
  const err = state.fieldErrors ?? {};

  useEffect(() => {
    if (state.ok) {
      toast.success(state.message ?? "Horário salvo.");
      router.push(backHref);
    }
  }, [state, router, backHref]);

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(() => action(formData));
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5">
      {initial.id ? <input type="hidden" name="id" value={initial.id} /> : null}
      <input type="hidden" name="semester_id" value={semesterId} />

      <Field id="subject_id" label="Matéria" error={err.subject_id}>
        <NativeSelect id="subject_id" name="subject_id" defaultValue={initial.subjectId} required>
          <option value="" disabled>
            Escolha a matéria
          </option>
          {subjects.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </NativeSelect>
      </Field>

      <fieldset className="flex flex-col gap-2">
        <legend className="text-foreground/90 mb-2 text-sm font-semibold">Dia da semana</legend>
        <div className="grid grid-cols-7 gap-1.5">
          {WEEK_ORDER.map((d) => (
            <label
              key={d}
              className={cn(
                "has-[:focus-visible]:ring-ring/40 grid h-11 cursor-pointer place-items-center rounded-xl border text-sm font-semibold transition-colors has-[:focus-visible]:ring-[3px]",
                weekday === d
                  ? "bg-primary text-primary-foreground border-transparent"
                  : "bg-card text-muted-foreground hover:text-foreground",
              )}
            >
              <input type="radio" name="weekday" value={d} checked={weekday === d} onChange={() => setWeekday(d)} className="sr-only" />
              {WEEKDAY_SHORT[d]}
            </label>
          ))}
        </div>
        {err.weekday ? <p className="text-destructive text-xs font-medium">{err.weekday}</p> : null}
      </fieldset>

      <div className="grid grid-cols-2 gap-3">
        <Field id="starts_at" label="Começa às" error={err.starts_at}>
          <Input id="starts_at" name="starts_at" type="time" defaultValue={initial.start} required />
        </Field>
        <Field id="ends_at" label="Termina às" error={err.ends_at}>
          <Input id="ends_at" name="ends_at" type="time" defaultValue={initial.end} required />
        </Field>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field id="room" label="Sala ou local" optional error={err.room}>
          <Input id="room" name="room" defaultValue={initial.room} placeholder="Ex.: Sala 3, Lab. de Anatomia" maxLength={60} />
        </Field>
        <Field
          id="practical_group_id"
          label="Para quem"
          error={err.practical_group_id}
          hint={groups.length === 0 ? "Sem grupos práticos neste semestre." : "Aula prática: escolha o grupo."}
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
      </div>

      <Field id="notes" label="Observação" optional error={err.notes} hint="Ex.: levar jaleco, quinzenal.">
        <Input id="notes" name="notes" defaultValue={initial.notes} maxLength={200} />
      </Field>

      <FormMessage state={state.ok ? {} : state} />
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="ghost" onClick={() => router.push(backHref)}>
          Voltar
        </Button>
        <SubmitButton pending={pending} pendingText="Salvando…">
          {initial.id ? "Salvar alterações" : "Criar horário"}
        </SubmitButton>
      </div>
    </form>
  );
}
