"use client";

import { useRef, useState, useTransition } from "react";
import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";

import { useIdempotentAction } from "@/components/admin/use-idempotent-action";
import { Field } from "@/components/forms/field";
import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/lib/toast";
import { deleteFaq, saveFaq } from "@/server/actions/ia";

export type FaqRow = { id: string; title: string; content: string; url: string | null; updated_at: string };

/** Formulário (nova/editar) + lista das perguntas frequentes que a IA consulta. */
export function FaqEditor({ faqs }: { faqs: FaqRow[] }) {
  const [editing, setEditing] = useState<FaqRow | null>(null);
  const [state, formAction] = useIdempotentAction(saveFaq);
  const [pending, startTransition] = useTransition();
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const [seenState, setSeenState] = useState(state);
  const [formKey, setFormKey] = useState(0);
  if (state !== seenState) {
    setSeenState(state);
    if (state.ok) {
      setEditing(null);
      setFormKey((k) => k + 1);
    }
  }

  function remove(id: string) {
    startTransition(async () => {
      const res = await deleteFaq(id);
      if (!res.ok) toast.error(res.message ?? "Não deu certo. Tente de novo.");
      else if (res.message) toast.success(res.message);
      setConfirmId(null);
    });
  }

  const err = state.fieldErrors ?? {};

  return (
    <div className="flex flex-col gap-4">
      <form
        ref={formRef}
        key={`${editing?.id ?? "nova"}-${formKey}`}
        action={formAction}
        className="surface squircle flex flex-col gap-4 rounded-2xl p-4"
        aria-label={editing ? "Editar pergunta" : "Nova pergunta"}
      >
        <h3 className="text-base font-bold">{editing ? "Editar pergunta" : "Nova pergunta"}</h3>
        <input type="hidden" name="id" value={editing?.id ?? ""} />
        <Field id="faq-title" label="Pergunta" error={err.title} hint='Do jeito que o aluno pergunta. Ex.: "Como justifico uma falta?"'>
          <Input id="faq-title" name="title" defaultValue={editing?.title} maxLength={200} required />
        </Field>
        <Field id="faq-content" label="Resposta" error={err.content} hint="A IA usa só este texto. Datas e valores aqui são repetidos exatamente.">
          <Textarea id="faq-content" name="content" defaultValue={editing?.content} maxLength={3000} required />
        </Field>
        <Field id="faq-url" label="Link" optional error={err.url} hint="Formulário, documento ou página da faculdade.">
          <Input id="faq-url" name="url" type="url" inputMode="url" defaultValue={editing?.url ?? ""} placeholder="https://" />
        </Field>
        <FormMessage state={state} />
        <div className="flex flex-wrap gap-2">
          <SubmitButton pendingText="Salvando…">
            {editing ? "Salvar alterações" : (
              <>
                <Plus aria-hidden /> Adicionar
              </>
            )}
          </SubmitButton>
          {editing ? (
            <Button type="button" variant="ghost" onClick={() => setEditing(null)}>
              Cancelar
            </Button>
          ) : null}
        </div>
      </form>

      {faqs.length === 0 ? (
        <p className="text-muted-foreground px-1 text-sm text-pretty">
          Nenhuma pergunta ainda. Comece pelas três que você mais responde no privado.
        </p>
      ) : (
        <ul className="surface squircle flex flex-col overflow-hidden rounded-2xl" aria-busy={pending || undefined}>
          {faqs.map((f) => (
            <li key={f.id} className="flex flex-col gap-1 py-2.5 pr-2 pl-4 not-first:border-t sm:flex-row sm:items-start sm:gap-3">
              <div className="min-w-0 flex-1 py-0.5">
                <p className="text-sm font-semibold text-pretty">{f.title}</p>
                <p className="text-muted-foreground line-clamp-2 text-xs text-pretty">{f.content}</p>
              </div>
              {confirmId === f.id ? (
                <div className="flex items-center gap-1.5">
                  <Button size="sm" variant="destructive" disabled={pending} onClick={() => remove(f.id)}>
                    {pending ? <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden /> : <Trash2 aria-hidden />}
                    Apagar
                  </Button>
                  <Button size="sm" variant="ghost" disabled={pending} onClick={() => setConfirmId(null)}>
                    Voltar
                  </Button>
                </div>
              ) : (
                <div className="-ml-2 flex items-center sm:ml-0">
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => {
                      setEditing(f);
                      formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
                    }}
                    aria-label={`Editar "${f.title}"`}
                  >
                    <Pencil aria-hidden />
                  </Button>
                  <Button size="icon" variant="ghost" onClick={() => setConfirmId(f.id)} aria-label={`Apagar "${f.title}"`}>
                    <Trash2 aria-hidden />
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
