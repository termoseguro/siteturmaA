"use client";

import type { ComponentProps } from "react";
import { useFormStatus } from "react-dom";
import { Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";

/**
 * Botão que mostra carregando enquanto a Server Action roda.
 * Fica desabilitado durante o envio (evita envio duplo). Quem envia o formulário
 * por conta própria (onSubmit + startTransition) pode passar `pending` direto.
 */
export function SubmitButton({
  children,
  pendingText,
  pending: pendingProp,
  disabled,
  ...props
}: ComponentProps<typeof Button> & { pendingText?: string; pending?: boolean }) {
  const { pending: formPending } = useFormStatus();
  const pending = formPending || Boolean(pendingProp);
  return (
    <Button type="submit" disabled={pending || disabled} aria-busy={pending || undefined} {...props}>
      {pending ? <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden /> : null}
      {pending && pendingText ? pendingText : children}
    </Button>
  );
}
