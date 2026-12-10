"use client";

import { useActionState, useState } from "react";
import { ChevronDown, Mail } from "lucide-react";

import { Field } from "@/components/forms/field";
import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { Input } from "@/components/ui/input";
import { initialActionState } from "@/lib/forms";
import { requestEmailCode } from "@/server/actions/auth";

/**
 * Alternativa ao Google: código por e-mail, recolhida num <details>
 * (funciona sem JavaScript). Abre sozinha se o servidor devolver erro.
 */
export function EmailCodeForm({ next }: { next: string }) {
  const [state, action] = useActionState(requestEmailCode, initialActionState);
  // Controlado: se o servidor recusar, o e-mail digitado não some.
  const [email, setEmail] = useState("");
  const [open, setOpen] = useState(false);
  const hasError = Boolean(state.message || state.fieldErrors);

  return (
    <details
      open={open || hasError}
      onToggle={(e) => setOpen(e.currentTarget.open)}
      className="group squircle surface rounded-2xl"
    >
      <summary className="focus-visible:ring-ring/40 flex min-h-14 cursor-pointer list-none items-center gap-3 rounded-2xl px-4 text-[0.95rem] font-semibold outline-none select-none focus-visible:ring-[3px] [&::-webkit-details-marker]:hidden">
        <span className="bg-secondary text-primary grid size-8 place-items-center rounded-full">
          <Mail className="size-4" aria-hidden />
        </span>
        <span className="flex-1">Entrar com código por e-mail</span>
        <ChevronDown
          className="text-muted-foreground size-4 transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none"
          aria-hidden
        />
      </summary>

      <form action={action} className="flex flex-col gap-3 px-4 pt-1 pb-4">
        <input type="hidden" name="next" value={next} />
        <Field id="email" label="Seu e-mail" error={state.fieldErrors?.email}>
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
        <SubmitButton variant="secondary" size="lg" className="h-12 w-full text-base" pendingText="Enviando...">
          Enviar código
        </SubmitButton>
      </form>
    </details>
  );
}
