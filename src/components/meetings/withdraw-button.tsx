"use client";

import { useState, useTransition } from "react";
import { Loader2, Undo2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { toast } from "@/lib/toast";
import { withdrawSuggestion } from "@/server/actions/meetings";

const NETWORK_ERROR = "Não foi possível retirar. Confira sua internet e tente de novo.";

/**
 * Retirar a própria sugestão de pauta. Confirmação em dois toques (sem modal): retirar apaga
 * os apoios dos colegas e conta no limite diário se enviar de novo, então não dá para "desfazer".
 */
export function WithdrawButton({ itemId }: { itemId: string }) {
  const [confirm, setConfirm] = useState(false);
  const [pending, start] = useTransition();

  if (!confirm) {
    return (
      <Button size="sm" variant="ghost" onClick={() => setConfirm(true)}>
        <Undo2 aria-hidden /> Retirar
      </Button>
    );
  }
  return (
    <span className="inline-flex flex-wrap gap-1" role="group" aria-label="Confirmar retirada da sugestão">
      <Button
        size="sm"
        variant="destructive"
        disabled={pending}
        onClick={() =>
          start(async () => {
            try {
              const res = await withdrawSuggestion(itemId);
              if (res.ok) toast.success("Sugestão retirada. Ela saiu da lista e os apoios foram apagados.");
              else toast.error(res.message ?? NETWORK_ERROR);
            } catch {
              toast.error(NETWORK_ERROR);
            }
            setConfirm(false);
          })
        }
      >
        {pending ? <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden /> : <Undo2 aria-hidden />} Sim, retirar
      </Button>
      <Button size="sm" variant="ghost" disabled={pending} onClick={() => setConfirm(false)}>
        Voltar
      </Button>
    </span>
  );
}
