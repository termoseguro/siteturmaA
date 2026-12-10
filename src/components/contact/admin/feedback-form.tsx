"use client";

import { startTransition, useEffect, useTransition, type FormEvent } from "react";
import { ClipboardList, Loader2 } from "lucide-react";

import { useIdempotentAction } from "@/components/admin/use-idempotent-action";
import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { FEEDBACK_STATUS_LABEL } from "@/lib/contact";
import { toast } from "@/lib/toast";
import { updateFeedback } from "@/server/actions/contact";
import { feedbackToDemand } from "@/server/actions/demands";

/** Situação da mensagem da ouvidoria + anotações internas da representação. */
export function FeedbackForm({
  id,
  status,
  notes,
  converted = false,
}: {
  id: string;
  status: string;
  notes: string | null;
  converted?: boolean;
}) {
  const [state, action, pending] = useIdempotentAction(updateFeedback);
  const [converting, startConvert] = useTransition();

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
      <div className="flex flex-wrap gap-2">
        <SubmitButton size="sm" variant="outline" pending={pending} pendingText="Salvando…">
          Salvar
        </SubmitButton>
        {converted ? null : (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={converting}
            onClick={() =>
              startConvert(async () => {
                const res = await feedbackToDemand(id);
                if (res.ok) toast.success(res.message ?? "Virou demanda.");
                else toast.error(res.message ?? "Não deu certo.");
              })
            }
          >
            {converting ? <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden /> : <ClipboardList aria-hidden />}
            Virar demanda
          </Button>
        )}
      </div>
    </form>
  );
}
