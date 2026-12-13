"use client";

import Link from "next/link";
import { startTransition, useActionState, type FormEvent } from "react";

import { CheckboxField } from "@/components/forms/checkbox-field";
import { Field } from "@/components/forms/field";
import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { initialActionState } from "@/lib/forms";
import { TEACHER_TITLES } from "@/lib/teachers";
import { registerTeacher } from "@/server/actions/teachers";
import { SubjectPicker } from "./subject-picker";

export function TeacherSignupForm({
  defaultName,
  subjects,
}: {
  defaultName: string;
  subjects: { id: string; name: string }[];
}) {
  const [state, action, pending] = useActionState(registerTeacher, initialActionState);
  const err = state.fieldErrors ?? {};

  // Envia por conta própria: se der erro, o que foi digitado continua no formulário.
  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending) return;
    const fd = new FormData(e.currentTarget);
    startTransition(() => action(fd));
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-6">
      <div className="surface squircle flex flex-col gap-4 rounded-2xl p-5">
        <div className="grid grid-cols-[8.5rem_1fr] gap-3">
          <Field id="title" label="Tratamento" error={err.title}>
            <NativeSelect id="title" name="title" defaultValue="Prof.">
              {TEACHER_TITLES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field id="full_name" label="Nome completo" error={err.full_name}>
            <Input id="full_name" name="full_name" required autoComplete="name" defaultValue={defaultName} maxLength={120} />
          </Field>
        </div>
        <Field
          id="display_name"
          label="Como a turma te chama"
          optional
          hint="Ex.: Ana, Dr. Marcos. É o nome que aparece nos recados."
          error={err.display_name}
        >
          <Input id="display_name" name="display_name" maxLength={40} />
        </Field>
      </div>

      <div className="surface squircle flex flex-col gap-3 rounded-2xl p-5">
        <div>
          <h2 id="subjects-label" className="font-semibold">
            Quais matérias você dá para esta turma?
          </h2>
          <p className="text-muted-foreground text-sm">Toque para marcar. Dá para mudar depois.</p>
        </div>
        <SubjectPicker subjects={subjects} labelledBy="subjects-label" />
      </div>

      <Field
        id="note"
        label="Algum recado para a representação?"
        optional
        hint="Ex.: em qual instituição você dá aula, ou como conferir que é você."
        error={err.note}
      >
        <Textarea id="note" name="note" rows={2} maxLength={500} />
      </Field>

      <CheckboxField
        id="consent"
        name="consent"
        required
        emphasis
        error={err.consent}
        label="Li e aceito os termos de uso e a política de privacidade"
        description={
          <>
            Seu nome aparece nos recados que você publicar. Veja os{" "}
            <Link href="/termos" className="text-primary underline underline-offset-2">
              termos
            </Link>{" "}
            e a{" "}
            <Link href="/privacidade" className="text-primary underline underline-offset-2">
              política de privacidade
            </Link>
            .
          </>
        }
      />

      <div className="flex flex-col gap-3">
        <FormMessage state={state} />
        <SubmitButton variant="brand" size="lg" className="h-14 w-full text-base" pending={pending} pendingText="Enviando...">
          Enviar cadastro
        </SubmitButton>
      </div>
    </form>
  );
}
