"use client";

import { useActionState } from "react";
import { ClipboardCheck } from "lucide-react";

import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { NativeSelect } from "@/components/ui/native-select";
import { initialActionState } from "@/lib/forms";
import { choosePracticalGroup } from "@/server/actions/onboarding";

/** Aparece na home quando os grupos práticos já existem e o aluno ainda não escolheu o seu. */
export function CompleteProfileCard({ groups }: { groups: { id: string; name: string }[] }) {
  const [state, action] = useActionState(choosePracticalGroup, initialActionState);

  return (
    <Card className="border-primary/40 bg-primary/5">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ClipboardCheck className="size-4" aria-hidden /> Complete seu cadastro
        </CardTitle>
        <CardDescription>Os grupos práticos saíram. Escolha o seu para receber os avisos certos.</CardDescription>
      </CardHeader>
      <CardContent>
        <form action={action} className="flex flex-col gap-2 sm:flex-row">
          <NativeSelect
            name="practical_group_id"
            defaultValue=""
            required
            aria-label="Grupo prático"
            aria-invalid={!!state.fieldErrors?.practical_group_id}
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
          <SubmitButton pendingText="Salvando...">Salvar</SubmitButton>
        </form>
        <div className="mt-2">
          <FormMessage state={state.fieldErrors?.practical_group_id ? { message: state.fieldErrors.practical_group_id } : state} />
        </div>
      </CardContent>
    </Card>
  );
}
