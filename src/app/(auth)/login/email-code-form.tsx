"use client";

import { useActionState, useState } from "react";
import { Mail } from "lucide-react";

import { Field } from "@/components/forms/field";
import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { Input } from "@/components/ui/input";
import { initialActionState } from "@/lib/forms";
import { requestEmailCode } from "@/server/actions/auth";

export function EmailCodeForm({ next }: { next: string }) {
  const [state, action] = useActionState(requestEmailCode, initialActionState);
  // Controlado: se o servidor recusar, o e-mail digitado não some.
  const [email, setEmail] = useState("");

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
          autoCapitalize="none"
          spellCheck={false}
          placeholder="voce@exemplo.com"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="h-12"
        />
      </Field>
      <FormMessage state={state} />
      <SubmitButton size="lg" className="h-12 w-full text-base" pendingText="Enviando...">
        <Mail aria-hidden /> Enviar código
      </SubmitButton>
    </form>
  );
}
