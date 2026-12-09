"use client";

import { useActionState } from "react";

import { Field } from "@/components/forms/field";
import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { Input } from "@/components/ui/input";
import { initialActionState } from "@/lib/forms";
import { requestEmailCode } from "@/server/actions/auth";

export function EmailCodeForm({ next }: { next: string }) {
  const [state, action] = useActionState(requestEmailCode, initialActionState);

  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="next" value={next} />
      <Field id="email" label="E-mail" error={state.fieldErrors?.email}>
        <Input
          id="email"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="voce@exemplo.com"
          required
          aria-invalid={Boolean(state.fieldErrors?.email)}
        />
      </Field>
      <FormMessage state={state} />
      <SubmitButton className="w-full" pendingText="Enviando...">
        Enviar código
      </SubmitButton>
    </form>
  );
}
