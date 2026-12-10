"use client";

import { startTransition, useState, type FormEvent } from "react";
import { Flag } from "lucide-react";

import { useIdempotentAction } from "@/components/admin/use-idempotent-action";
import { Field } from "@/components/forms/field";
import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { reportClassified } from "@/server/actions/classifieds";
import { reportPost } from "@/server/actions/mural";

/** "Denunciar": abre um campo curto de motivo. Com 3 denúncias o anúncio/post sai do ar. */
export function ReportForm({
  id,
  kind = "classified",
  startOpen = false,
  onCancel,
}: {
  id: string;
  kind?: "classified" | "post";
  startOpen?: boolean;
  onCancel?: () => void;
}) {
  const [open, setOpen] = useState(startOpen);
  const [state, action, pending] = useIdempotentAction(kind === "post" ? reportPost : reportClassified);

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(() => action(formData));
  }

  if (state.ok) return <FormMessage state={state} />;

  if (!open) {
    return (
      <Button variant="ghost" size="sm" className="text-muted-foreground self-center" onClick={() => setOpen(true)}>
        <Flag aria-hidden /> {kind === "post" ? "Denunciar post" : "Denunciar anúncio"}
      </Button>
    );
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3 rounded-2xl border p-4">
      <input type="hidden" name="id" value={id} />
      <Field id={`reason-${id}`} label="O que há de errado?" error={state.fieldErrors?.reason}>
        <Input id={`reason-${id}`} name="reason" maxLength={300} placeholder="Ex.: golpe, item proibido, ofensivo" autoFocus required />
      </Field>
      <FormMessage state={state} />
      <div className="flex gap-2">
        <SubmitButton pending={pending} variant="destructive" pendingText="Enviando…">
          Enviar denúncia
        </SubmitButton>
        <Button
          type="button"
          variant="ghost"
          onClick={() => {
            setOpen(false);
            onCancel?.();
          }}
        >
          Cancelar
        </Button>
      </div>
    </form>
  );
}
