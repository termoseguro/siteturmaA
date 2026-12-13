"use client";

import { startTransition, useEffect, useRef, useState, type FormEvent } from "react";
import { Plus } from "lucide-react";

import { useIdempotentAction } from "@/components/admin/use-idempotent-action";
import { Field } from "@/components/forms/field";
import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { DEMAND_CATEGORIES, DEMAND_CATEGORY_LABEL } from "@/lib/demands";
import { proposeDemand } from "@/server/actions/demands";

/** "Propor um pedido": vai para a triagem da representação antes de aparecer para a turma. */
export function ProposeForm() {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useIdempotentAction(proposeDemand);
  const ref = useRef<HTMLFormElement>(null);
  const err = state.fieldErrors ?? {};

  useEffect(() => {
    if (state.ok) ref.current?.reset();
  }, [state]);

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(() => action(formData));
  }

  if (!open) {
    return (
      <Button variant="outline" className="self-start" onClick={() => setOpen(true)}>
        <Plus aria-hidden /> Propor um pedido
      </Button>
    );
  }

  return (
    <form ref={ref} onSubmit={onSubmit} className="surface squircle flex flex-col gap-4 rounded-3xl p-5">
      <div>
        <h2 className="text-lg font-bold tracking-[-0.02em]">Propor um pedido à coordenação</h2>
        <p className="text-muted-foreground text-sm text-pretty">
          A representação analisa e, se fizer sentido para a turma, publica e leva à coordenação. Quer reclamar sem se
          identificar? Use a ouvidoria anônima em Contato.
        </p>
      </div>
      <Field id="title" label="O que a turma precisa" error={err.title}>
        <Input id="title" name="title" maxLength={120} required placeholder="Ex.: Ar-condicionado da sala 3 não funciona" />
      </Field>
      <Field id="category" label="Categoria" error={err.category}>
        <NativeSelect id="category" name="category" defaultValue="geral">
          {DEMAND_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {DEMAND_CATEGORY_LABEL[c]}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <Field id="description" label="Detalhes" optional error={err.description}>
        <Textarea id="description" name="description" rows={3} maxLength={2000} placeholder="Desde quando, quem é afetado, ideia de solução" />
      </Field>
      <FormMessage state={state} />
      <div className="flex gap-2">
        <SubmitButton pending={pending} pendingText="Enviando…" variant="brand">
          Enviar proposta
        </SubmitButton>
        <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
          Fechar
        </Button>
      </div>
    </form>
  );
}
