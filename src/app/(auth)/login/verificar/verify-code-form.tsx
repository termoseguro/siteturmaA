"use client";

import { useActionState } from "react";

import { Field } from "@/components/forms/field";
import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { Input } from "@/components/ui/input";
import { initialActionState } from "@/lib/forms";
import { verifyEmailCode } from "@/server/actions/auth";

export function VerifyCodeForm({ next }: { next: string }) {
  const [state, action] = useActionState(verifyEmailCode, initialActionState);

  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="next" value={next} />
      <Field id="token" label="Código" error={state.fieldErrors?.token}>
        <Input
          id="token"
          name="token"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="\d{6}"
          maxLength={6}
          placeholder="000000"
          className="text-center text-2xl tracking-[0.5em]"
          required
          autoFocus
          aria-invalid={Boolean(state.fieldErrors?.token)}
        />
      </Field>
      <FormMessage state={state} />
      <SubmitButton className="w-full" pendingText="Conferindo...">
        Entrar
      </SubmitButton>
    </form>
  );
}
