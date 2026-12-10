"use client";

import { startTransition, useEffect, useRef, useState, type FormEvent } from "react";
import { MessageSquareText, ShieldCheck } from "lucide-react";

import { useIdempotentAction } from "@/components/admin/use-idempotent-action";
import { Field } from "@/components/forms/field";
import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { FEEDBACK_CATEGORIES, FEEDBACK_CATEGORY_LABEL, QUESTION_TOPICS, QUESTION_TOPIC_LABEL } from "@/lib/contact";
import type { ActionState } from "@/lib/forms";
import { cn } from "@/lib/utils";
import { sendFeedback, sendQuestion } from "@/server/actions/contact";

type Mode = "question" | "feedback";

/** Duas formas de falar com a representação: identificado (com resposta) ou anônimo (ouvidoria). */
export function ContactForms({ initialMode = "question" }: { initialMode?: Mode }) {
  const [mode, setMode] = useState<Mode>(initialMode);

  return (
    <div className="flex flex-col gap-4">
      <div role="radiogroup" aria-label="Como você quer falar" className="bg-muted grid grid-cols-2 gap-1 rounded-2xl p-1">
        {(
          [
            { value: "question", label: "Com meu nome", icon: MessageSquareText },
            { value: "feedback", label: "Anônimo", icon: ShieldCheck },
          ] as const
        ).map(({ value, label, icon: Icon }) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={mode === value}
            onClick={() => setMode(value)}
            className={cn(
              "focus-visible:ring-ring/40 flex min-h-11 items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-colors outline-none focus-visible:ring-[3px]",
              mode === value ? "bg-card text-foreground shadow-card" : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Icon className="size-4" aria-hidden />
            {label}
          </button>
        ))}
      </div>

      {mode === "question" ? <QuestionForm key="q" /> : <FeedbackForm key="f" />}
    </div>
  );
}

function useResetOnSuccess(state: ActionState) {
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) ref.current?.reset();
  }, [state]);
  return ref;
}

function QuestionForm() {
  const [state, action, pending] = useIdempotentAction(sendQuestion);
  const ref = useResetOnSuccess(state);
  const err = state.fieldErrors ?? {};
  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(() => action(formData));
  }
  return (
    <form ref={ref} onSubmit={onSubmit} className="flex flex-col gap-4">
      <p className="text-muted-foreground text-sm text-pretty">
        A representação vê seu nome e responde por aqui. Bom para dúvidas, pedidos e sugestões.
      </p>
      <Field id="topic" label="Assunto" error={err.topic}>
        <NativeSelect id="topic" name="topic" defaultValue="geral">
          {QUESTION_TOPICS.map((t) => (
            <option key={t} value={t}>
              {QUESTION_TOPIC_LABEL[t]}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <Field id="question" label="Mensagem" error={err.question}>
        <Textarea id="question" name="question" rows={4} maxLength={2000} required placeholder="Escreva sua dúvida ou pedido" />
      </Field>
      <FormMessage state={state} />
      <SubmitButton pending={pending} pendingText="Enviando…" variant="brand">
        Enviar para a representação
      </SubmitButton>
    </form>
  );
}

function FeedbackForm() {
  const [state, action, pending] = useIdempotentAction(sendFeedback);
  const ref = useResetOnSuccess(state);
  const err = state.fieldErrors ?? {};
  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(() => action(formData));
  }
  return (
    <form ref={ref} onSubmit={onSubmit} className="flex flex-col gap-4">
      <p className="bg-success/10 text-success flex gap-2 rounded-xl px-3.5 py-3 text-sm font-medium text-pretty">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
        Ninguém fica sabendo quem enviou, nem a representação: a mensagem é guardada sem o seu nome e sem o horário exato.
        Por isso não dá para responder você.
      </p>
      <Field id="category" label="Sobre o quê" error={err.category}>
        <NativeSelect id="category" name="category" defaultValue="geral">
          {FEEDBACK_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {FEEDBACK_CATEGORY_LABEL[c]}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <Field id="body" label="Mensagem" error={err.body} hint="Evite escrever detalhes que identifiquem você.">
        <Textarea id="body" name="body" rows={5} maxLength={4000} required placeholder="O que está acontecendo?" />
      </Field>
      <FormMessage state={state} />
      <SubmitButton pending={pending} pendingText="Enviando…" variant="brand">
        Enviar anonimamente
      </SubmitButton>
    </form>
  );
}
