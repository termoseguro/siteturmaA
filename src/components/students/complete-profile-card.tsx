"use client";

import { useActionState } from "react";

import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { Tape } from "@/components/brand/paper-card";
import { NativeSelect } from "@/components/ui/native-select";
import { initialActionState } from "@/lib/forms";
import { choosePracticalGroup } from "@/server/actions/onboarding";

/** Aparece na home quando os grupos práticos já existem e o aluno ainda não escolheu o seu. Visual de bilhete colado. */
export function CompleteProfileCard({ groups }: { groups: { id: string; name: string }[] }) {
  const [state, action] = useActionState(choosePracticalGroup, initialActionState);
  const error = state.fieldErrors?.practical_group_id;

  return (
    <section
      aria-labelledby="grupo-pratico-titulo"
      className="paper relative mt-3 rounded-sm px-5 pt-6 pb-5"
    >
      <Tape className="left-10 -rotate-3" />
      <h2 id="grupo-pratico-titulo" className="font-serif text-xl leading-tight text-balance">
        Falta um detalhe na sua página
      </h2>
      <p className="text-muted-foreground mt-1 text-sm text-pretty">
        Os grupos práticos saíram. Escolha o seu para receber os avisos certos.
      </p>
      <form action={action} className="mt-4 flex flex-col gap-2 sm:flex-row">
        <NativeSelect
          name="practical_group_id"
          defaultValue=""
          required
          aria-label="Grupo prático"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "grupo-pratico-erro" : undefined}
          className="h-11"
        >
          <option value="" disabled>
            Escolha seu grupo...
          </option>
          {groups.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </NativeSelect>
        <SubmitButton className="h-11 sm:w-auto" pendingText="Salvando...">
          Salvar
        </SubmitButton>
      </form>
      {error ? (
        <p id="grupo-pratico-erro" role="alert" className="text-destructive mt-2 text-xs font-medium">
          {error}
        </p>
      ) : (
        <FormMessage state={state} className="mt-2" />
      )}
    </section>
  );
}
