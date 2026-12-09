"use client";

import { useActionState, useEffect, useRef } from "react";

import { Field } from "@/components/forms/field";
import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { Input } from "@/components/ui/input";
import { initialActionState } from "@/lib/forms";
import { addGroup, createSemester } from "@/server/actions/admin";

export function CreateSemesterForm() {
  const [state, action] = useActionState(createSemester, initialActionState);
  const err = state.fieldErrors ?? {};
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2">
      <Field id="code" label="Código (vira a rota)" hint="Ex.: 2a → /2a" error={err.code}>
        <Input id="code" name="code" placeholder="2a" required aria-invalid={!!err.code} />
      </Field>
      <Field id="label" label="Nome" error={err.label}>
        <Input id="label" name="label" placeholder="2º semestre — 2027.2" required aria-invalid={!!err.label} />
      </Field>
      <Field id="starts_on" label="Início" error={err.starts_on}>
        <Input id="starts_on" name="starts_on" type="date" required />
      </Field>
      <Field id="ends_on" label="Fim" error={err.ends_on}>
        <Input id="ends_on" name="ends_on" type="date" required aria-invalid={!!err.ends_on} />
      </Field>
      <div className="flex flex-col gap-2 sm:col-span-2">
        <FormMessage state={state} />
        <SubmitButton pendingText="Criando...">Criar semestre</SubmitButton>
      </div>
    </form>
  );
}

export function AddGroupForm({ semesterId }: { semesterId: string }) {
  const [state, action] = useActionState(addGroup, initialActionState);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) ref.current?.reset();
  }, [state]);
  return (
    <form ref={ref} action={action} className="flex flex-col gap-1">
      <input type="hidden" name="semester_id" value={semesterId} />
      <div className="flex gap-2">
        <Input name="name" placeholder="Novo grupo, ex.: Grupo 3" aria-label="Nome do grupo" className="h-9" />
        <SubmitButton size="sm" variant="outline">
          Adicionar
        </SubmitButton>
      </div>
      {state.fieldErrors?.name ? <p className="text-destructive text-xs">{state.fieldErrors.name}</p> : null}
    </form>
  );
}
