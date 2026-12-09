"use client";

import { useActionState, useCallback, useEffect, useRef } from "react";

import { initialActionState, type ActionState } from "@/lib/forms";

function newKey() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : // Navegadores muito antigos: ainda gera um uuid v4 válido para o servidor.
      "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) =>
        (Number(c) ^ (Math.random() * 16) >> (Number(c) / 4)).toString(16),
      );
}

/**
 * useActionState + chave de idempotência. Cada envio leva um `idempotency_key`
 * gerado no navegador; cliques repetidos antes da resposta reusam a mesma chave
 * e o servidor devolve o mesmo resultado sem criar de novo (ver runOnce em
 * src/server/actions/admin.ts). A chave é trocada a cada resposta.
 */
export function useIdempotentAction(action: (prev: ActionState, formData: FormData) => Promise<ActionState>) {
  const [state, dispatch, pending] = useActionState(action, initialActionState);
  const key = useRef<string | null>(null);

  useEffect(() => {
    key.current = null; // resposta chegou: o próximo envio é uma nova intenção
  }, [state]);

  const formAction = useCallback(
    (formData: FormData) => {
      key.current ??= newKey();
      formData.set("idempotency_key", key.current);
      dispatch(formData);
    },
    [dispatch],
  );

  return [state, formAction, pending] as const;
}
