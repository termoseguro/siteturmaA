"use client";

import { startTransition, useTransition, type FormEvent } from "react";
import { LogOut } from "lucide-react";

import { useIdempotentAction } from "@/components/admin/use-idempotent-action";
import { Field } from "@/components/forms/field";
import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { toast } from "@/lib/toast";
import { joinLot, leaveLot } from "@/server/actions/group-buys";

const NETWORK_ERROR = "Não foi possível salvar. Confira sua internet e tente de novo.";

/** Entrar na compra (ou mudar o pedido): opção, quantidade e observação. */
export function JoinForm({
  lotId,
  options,
  mine,
}: {
  lotId: string;
  options: string[];
  mine: { option: string | null; quantity: number; note: string | null } | null;
}) {
  const [state, action, pending] = useIdempotentAction(joinLot);
  const [leaving, startLeave] = useTransition();
  const err = state.fieldErrors ?? {};

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(() => action(formData));
  }

  return (
    <form onSubmit={onSubmit} className="surface squircle flex flex-col gap-4 rounded-3xl p-5">
      <h2 className="text-lg font-bold tracking-[-0.02em]">{mine ? "Seu pedido" : "Quero entrar"}</h2>
      <input type="hidden" name="post_id" value={lotId} />
      <div className="grid grid-cols-[1fr_6rem] gap-3">
        {options.length ? (
          <Field id="option" label="Opção" error={err.option}>
            <NativeSelect id="option" name="option" defaultValue={mine?.option ?? ""} required>
              <option value="" disabled>
                Escolha
              </option>
              {options.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </NativeSelect>
          </Field>
        ) : (
          <span />
        )}
        <Field id="quantity" label="Quantidade" error={err.quantity}>
          <Input id="quantity" name="quantity" type="number" min={1} max={50} defaultValue={mine?.quantity ?? 1} inputMode="numeric" required />
        </Field>
      </div>
      <Field id="note" label="Observação" optional error={err.note}>
        <Input id="note" name="note" defaultValue={mine?.note ?? ""} maxLength={200} placeholder="Ex.: nome para bordar" />
      </Field>
      <FormMessage state={state} />
      <div className="flex flex-wrap gap-2">
        <SubmitButton pending={pending} pendingText="Salvando…" variant="brand">
          {mine ? "Atualizar pedido" : "Entrar na compra"}
        </SubmitButton>
        {mine ? (
          <Button
            type="button"
            variant="ghost"
            disabled={leaving}
            onClick={() => {
              // Guarda o pedido para o "Desfazer" refazer igualzinho.
              const snapshot = mine;
              startLeave(async () => {
                try {
                  const res = await leaveLot(lotId);
                  if (!res.ok) {
                    toast.error(res.message ?? NETWORK_ERROR);
                    return;
                  }
                  toast.success("Você saiu da compra. Seu pedido foi apagado.", {
                    action: {
                      label: "Desfazer",
                      onClick: () =>
                        startLeave(async () => {
                          const fd = new FormData();
                          fd.set("post_id", lotId);
                          fd.set("option", snapshot.option ?? "");
                          fd.set("quantity", String(snapshot.quantity));
                          fd.set("note", snapshot.note ?? "");
                          try {
                            const back = await joinLot({}, fd);
                            if (back.ok) toast.success("Pronto, você voltou para a compra com o mesmo pedido.");
                            else toast.error(back.message ?? NETWORK_ERROR);
                          } catch {
                            toast.error(NETWORK_ERROR);
                          }
                        }),
                    },
                  });
                } catch {
                  toast.error(NETWORK_ERROR);
                }
              });
            }}
          >
            <LogOut aria-hidden /> Sair da compra
          </Button>
        ) : null}
      </div>
    </form>
  );
}
