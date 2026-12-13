"use client";

import { useTransition } from "react";
import { Undo2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { toast } from "@/lib/toast";
import { withdrawSuggestion } from "@/server/actions/meetings";

export function WithdrawButton({ itemId }: { itemId: string }) {
  const [pending, start] = useTransition();
  return (
    <Button
      size="sm"
      variant="ghost"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const res = await withdrawSuggestion(itemId);
          if (res.ok) toast.success(res.message ?? "Feito.");
          else toast.error(res.message ?? "Não deu certo.");
        })
      }
    >
      <Undo2 aria-hidden /> Retirar
    </Button>
  );
}
