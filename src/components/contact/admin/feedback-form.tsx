"use client";

import { startTransition, useEffect, type FormEvent } from "react";

import { useIdempotentAction } from "@/components/admin/use-idempotent-action";
import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { FEEDBACK_STATUS_LABEL } from "@/lib/contact";
import { toast } from "@/lib/toast";
import { updateFeedback } from "@/server/actions/contact";

/** Situação da mensagem da ouvidoria + anotações internas da representação. */
export function FeedbackForm({ id, status, notes }: { id: string; status: string; notes: string | null }) {
  const [state, action, pending] = useIdempotentAction(updateFeedback);

  useEffect(() => {
    if (state.ok) toast.success(state.message ?? "Salvo.");
  }, [state]);

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(() => action(formData));
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-2">
      <input type="hidden" name="id" value={id} />
      <div className="grid grid-cols-[auto_1fr] items-center gap-2">
        <label htmlFor={`status-${id}`} className="text-sm font-semibold">
          Situação
        </label>
        <NativeSelect id={`status-${id}`} name="status" defaultValue={status === "converted" ? "triaged" : status}>
          {(["new", "triaged", "dismissed"] as const).map((s) => (
            <option key={s} value={s}>
              {FEEDBACK_STATUS_LABEL[s]}
            </option>
          ))}
        </NativeSelect>
      </div>
      <label htmlFor={`notes-${id}`} className="sr-only">
        Anotações internas
      </label>
      <Textarea
        id={`notes-${id}`}
        name="staff_notes"
        rows={2}
        maxLength={2000}
        defaultValue={notes ?? ""}
        placeholder="Anotações internas (o que foi feito)"
      />
      {state.ok ? null : <FormMessage state={state} />}
      <SubmitButton size="sm" variant="outline" className="self-start" pending={pending} pendingText="Salvando…">
        Salvar
      </SubmitButton>
    </form>
  );
}
