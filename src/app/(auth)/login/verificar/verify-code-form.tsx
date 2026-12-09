"use client";

import { useActionState, useEffect, useRef, useState } from "react";

import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { Label } from "@/components/ui/label";
import { initialActionState } from "@/lib/forms";
import { cn } from "@/lib/utils";
import { verifyEmailCode } from "@/server/actions/auth";

const LENGTH = 6;

/**
 * Código de 6 números: preenchimento automático do celular (one-time-code),
 * colar o código inteiro (mesmo com espaços ou texto em volta) e envio automático
 * ao completar os 6 dígitos.
 */
export function VerifyCodeForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState(verifyEmailCode, initialActionState);
  const [code, setCode] = useState("");
  const formRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  /** Último código enviado automaticamente: não reenvia o mesmo código errado. */
  const autoSent = useRef("");
  const error = state.fieldErrors?.token;

  // Completou 6 dígitos (digitando, colando ou pelo autofill): envia sozinho.
  useEffect(() => {
    if (code.length !== LENGTH || code === autoSent.current) return;
    autoSent.current = code;
    formRef.current?.requestSubmit();
  }, [code]);

  // Código recusado: seleciona tudo para a pessoa já digitar por cima.
  useEffect(() => {
    if (state.fieldErrors?.token) inputRef.current?.select();
  }, [state]);

  return (
    <form ref={formRef} action={action} className="flex flex-col gap-4">
      <input type="hidden" name="next" value={next} />
      <div className="flex flex-col gap-2">
        <Label htmlFor="token">Código</Label>
        <input
          ref={inputRef}
          id="token"
          name="token"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]{6}"
          enterKeyHint="go"
          required
          autoFocus
          value={code}
          onChange={(e) => {
            const digits = e.target.value.replace(/\D/g, "").slice(0, LENGTH);
            if (digits.length < LENGTH) autoSent.current = ""; // apagou: pode reenviar sozinho depois
            setCode(digits);
          }}
          readOnly={pending}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "token-error" : "token-hint"}
          className={cn(
            "bg-card border-input h-16 w-full rounded-xl border text-center font-mono text-3xl tracking-[0.55em] tabular-nums shadow-xs transition-[color,box-shadow] outline-none",
            "focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]",
            "aria-invalid:border-destructive aria-invalid:ring-destructive/20",
            "placeholder:text-muted-foreground/40 pl-[0.55em]",
          )}
          placeholder="000000"
        />
        {error ? (
          <p id="token-error" className="text-destructive text-xs font-medium">
            {error}
          </p>
        ) : (
          <p id="token-hint" className="text-muted-foreground text-xs">
            Pode colar o código inteiro; a gente confere sozinho quando chegar no 6º número.
          </p>
        )}
      </div>
      <FormMessage state={state} />
      <SubmitButton size="lg" className="h-12 w-full text-base" disabled={code.length !== LENGTH} pendingText="Conferindo...">
        Entrar no álbum
      </SubmitButton>
    </form>
  );
}
