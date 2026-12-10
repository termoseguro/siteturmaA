"use client";

import { useTransition } from "react";

import { initialActionState } from "@/lib/forms";
import { toast } from "@/lib/toast";
import { logAbsence, undoAbsenceLog, type LogResult } from "@/server/actions/absences";

function newKey() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : undefined;
}

/**
 * Lançar falta de qualquer lugar (atalho da grade ou formulário manual) com o mesmo
 * feedback: toast com "Desfazer" no sucesso, mensagem clara no erro.
 */
export function useLogAbsence() {
  const [pending, startTransition] = useTransition();

  function log(input: { subjectId: string; day: string; quantity: number }, onDone?: (res: LogResult) => void) {
    const fd = new FormData();
    fd.set("subject_id", input.subjectId);
    fd.set("occurred_on", input.day);
    fd.set("quantity", String(input.quantity));
    const key = newKey();
    if (key) fd.set("idempotency_key", key);

    startTransition(async () => {
      const res = await logAbsence(initialActionState, fd);
      onDone?.(res);
      if (res.ok && res.undo) {
        const undo = res.undo;
        toast.success(res.message ?? "Falta lançada.", {
          action: {
            label: "Desfazer",
            onClick: () =>
              startTransition(async () => {
                const back = await undoAbsenceLog(undo);
                if (back.ok) toast({ title: back.message ?? "Lançamento desfeito." });
                else toast.error(back.message ?? "Não foi possível desfazer.");
              }),
          },
        });
      } else if (!res.ok) {
        const firstField = res.fieldErrors ? Object.values(res.fieldErrors)[0] : undefined;
        toast.error(firstField ?? res.message ?? "Não foi possível lançar. Tente de novo.");
      }
    });
  }

  return { log, pending };
}
