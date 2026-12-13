"use client";

import { startTransition, useEffect, useRef, useState, type FormEvent } from "react";
import { MessageSquarePlus } from "lucide-react";

import { useIdempotentAction } from "@/components/admin/use-idempotent-action";
import { Field } from "@/components/forms/field";
import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { suggestAgendaItem } from "@/server/actions/meetings";

/** "Sugerir um assunto": aparece na hora para a turma apoiar; a representação decide se entra na pauta. */
export function SuggestForm({ meetingId }: { meetingId: string }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useIdempotentAction(suggestAgendaItem);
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
        <MessageSquarePlus aria-hidden /> Sugerir um assunto
      </Button>
    );
  }

  return (
    <form ref={ref} onSubmit={onSubmit} className="surface squircle flex flex-col gap-4 rounded-3xl p-5">
      <input type="hidden" name="meeting_id" value={meetingId} />
      <div>
        <h3 className="text-lg font-bold tracking-[-0.02em]">Sugerir um assunto</h3>
        <p className="text-muted-foreground text-sm text-pretty">
          Sua sugestão aparece com o seu nome para a turma apoiar. A representação decide o que entra na pauta e explica
          quando algo fica de fora.
        </p>
      </div>
      <Field id="suggest-title" label="Assunto" error={err.title}>
        <Input id="suggest-title" name="title" maxLength={160} required placeholder="Ex.: Data da formatura do semestre" />
      </Field>
      <Field id="suggest-description" label="Por que discutir" optional error={err.description}>
        <Textarea id="suggest-description" name="description" rows={3} maxLength={1000} placeholder="Contexto, proposta ou dúvida" />
      </Field>
      <FormMessage state={state} />
      <div className="flex gap-2">
        <SubmitButton pending={pending} pendingText="Enviando…" variant="brand">
          Enviar sugestão
        </SubmitButton>
        <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
          Fechar
        </Button>
      </div>
    </form>
  );
}
