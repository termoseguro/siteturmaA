"use client";

import { useActionState } from "react";
import { UsersRound } from "lucide-react";

import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { NativeSelect } from "@/components/ui/native-select";
import { initialActionState } from "@/lib/forms";
import { choosePracticalGroup } from "@/server/actions/onboarding";

/** Aparece na home quando os grupos práticos já existem e o aluno ainda não escolheu o seu. Cartão de ação em destaque suave. */
export function CompleteProfileCard({ groups }: { groups: { id: string; name: string }[] }) {
  const [state, action] = useActionState(choosePracticalGroup, initialActionState);
  const error = state.fieldErrors?.practical_group_id;

  return (
    <section
      aria-labelledby="grupo-pratico-titulo"
      className="surface bg-brand-soft squircle relative rounded-2xl p-5"
    >
      <div className="flex items-start gap-3">
        <span className="bg-brand squircle grid size-11 shrink-0 place-items-center rounded-xl text-white">
          <UsersRound className="size-5" aria-hidden />
        </span>
        <div className="min-w-0">
          <h2 id="grupo-pratico-titulo" className="text-[1.05rem] leading-tight">
            Escolha seu grupo prático
          </h2>
          <p className="text-muted-foreground mt-1 text-sm text-pretty">
            Os grupos saíram. Escolha o seu para receber os avisos certos.
          </p>
        </div>
      </div>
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
