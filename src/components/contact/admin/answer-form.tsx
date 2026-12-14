"use client";

import { startTransition, useState, useTransition, type FormEvent } from "react";
import { Archive, Loader2 } from "lucide-react";

import { useIdempotentAction } from "@/components/admin/use-idempotent-action";
import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/lib/toast";
import { answerQuestion, closeQuestion } from "@/server/actions/contact";

/** Responder (o aluno vê na página de contato) ou arquivar uma mensagem. */
export function AnswerForm({ id, initialAnswer }: { id: string; initialAnswer?: string | null }) {
  const [state, action, pending] = useIdempotentAction(answerQuestion);
  const [archiving, startArchive] = useTransition();
  const [editing, setEditing] = useState(!initialAnswer);

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(() => action(formData));
  }

  if (!editing) {
    return (
      <Button size="sm" variant="ghost" className="self-start" onClick={() => setEditing(true)}>
        Editar resposta
      </Button>
    );
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-2">
      <input type="hidden" name="id" value={id} />
      <label htmlFor={`answer-${id}`} className="sr-only">
        Resposta
      </label>
      <Textarea
        id={`answer-${id}`}
        name="answer"
        rows={3}
        maxLength={4000}
        defaultValue={initialAnswer ?? ""}
        placeholder="Escreva a resposta"
        required
      />
      {initialAnswer ? null : (
        <label className="flex min-h-11 items-center gap-2.5 text-sm">
          <input type="checkbox" name="teach" className="accent-primary size-4" />
          <span className="text-pretty">Ensinar a IA (vira pergunta frequente, sem o nome do aluno)</span>
        </label>
      )}
      {state.ok ? null : <FormMessage state={state} />}
      <div className="flex flex-wrap gap-2">
        <SubmitButton size="sm" pending={pending} pendingText="Enviando…">
          {initialAnswer ? "Salvar resposta" : "Responder"}
        </SubmitButton>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          disabled={archiving}
          onClick={() =>
            startArchive(async () => {
              const res = await closeQuestion(id);
              if (res.ok) toast.success(res.message ?? "Arquivada.");
              else toast.error(res.message ?? "Não deu certo.");
            })
          }
        >
          {archiving ? <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden /> : <Archive aria-hidden />}
          Arquivar
        </Button>
      </div>
    </form>
  );
}
