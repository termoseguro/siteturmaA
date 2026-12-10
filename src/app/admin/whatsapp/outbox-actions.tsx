"use client";

import { useTransition } from "react";
import { RotateCcw, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { toast } from "@/lib/toast";
import { cancelOutboxMessage, retryOutboxMessage } from "@/server/actions/whatsapp";

/** Cancelar (pendente) ou reenfileirar (falha/cancelada) uma mensagem da fila. */
export function OutboxActions({ id, status, isReply }: { id: string; status: string; isReply: boolean }) {
  const [pending, start] = useTransition();

  function run(action: (id: string) => Promise<{ ok?: boolean; message?: string }>) {
    start(async () => {
      const res = await action(id);
      if (res.ok) toast.success(res.message ?? "Pronto.");
      else toast.error(res.message ?? "Não foi possível.");
    });
  }

  if (status === "pending") {
    return (
      <Button type="button" size="sm" variant="ghost" disabled={pending} onClick={() => run(cancelOutboxMessage)}>
        <X aria-hidden />
        {pending ? "Cancelando…" : "Cancelar"}
      </Button>
    );
  }
  // Resposta antiga não volta: chegaria fora de contexto (e o drenador descarta depois de 30 min).
  if ((status === "failed" || status === "skipped") && !isReply) {
    return (
      <Button type="button" size="sm" variant="outline" disabled={pending} onClick={() => run(retryOutboxMessage)}>
        <RotateCcw aria-hidden />
        {pending ? "Enfileirando…" : "Reenfileirar"}
      </Button>
    );
  }
  return null;
}
