"use client";

import { startTransition, useEffect, type FormEvent } from "react";
import { useRouter } from "next/navigation";

import { useIdempotentAction } from "@/components/admin/use-idempotent-action";
import { PhotoPicker } from "@/components/classifieds/photo-picker";
import { Field } from "@/components/forms/field";
import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { TagInput } from "@/components/forms/tag-input";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/lib/toast";
import { saveLot } from "@/server/actions/group-buys";

export type LotFormValues = {
  id?: string;
  title: string;
  description: string;
  unitPrice: string;
  minQuantity: string;
  deadline: string; // AAAA-MM-DD
  options: string[];
  pickupInfo: string;
  paymentInfo: string;
  photoUrl?: string | null;
};

export function LotForm({ userId, initial, doneHref }: { userId: string; initial: LotFormValues; doneHref: string }) {
  const router = useRouter();
  const [state, action, pending] = useIdempotentAction(saveLot);
  const err = state.fieldErrors ?? {};

  useEffect(() => {
    if (state.ok) {
      toast.success(state.message ?? "Salvo.");
      const id = "id" in state && typeof state.id === "string" ? state.id : "";
      router.push(doneHref.replace(":id", id));
    }
  }, [state, router, doneHref]);

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(() => action(formData));
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5">
      {initial.id ? <input type="hidden" name="id" value={initial.id} /> : null}
      <Field id="title" label="O que vamos comprar" error={err.title}>
        <Input id="title" name="title" defaultValue={initial.title} maxLength={100} required placeholder="Ex.: Jaleco bordado com o nome da turma" />
      </Field>
      <Field id="description" label="Detalhes" optional error={err.description} hint="Fornecedor, modelo, prazo de entrega.">
        <Textarea id="description" name="description" defaultValue={initial.description} rows={4} maxLength={2000} />
      </Field>
      <Field id="options" label="Opções" optional hint="Tamanhos, cores ou modelos. Enter para adicionar. Deixe vazio se for item único.">
        <TagInput id="options" name="options" defaultValue={initial.options} limit={20} placeholder="Ex.: P" suggestions={["PP", "P", "M", "G", "GG"]} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field id="unit_price" label="Preço por unidade" optional error={err.unit_price} hint="Em reais (R$).">
          <Input id="unit_price" name="unit_price" defaultValue={initial.unitPrice} inputMode="decimal" placeholder="0,00" />
        </Field>
        <Field id="min_quantity" label="Mínimo para fechar" optional error={err.min_quantity} hint="Unidades para fechar.">
          <Input id="min_quantity" name="min_quantity" defaultValue={initial.minQuantity} inputMode="numeric" placeholder="Ex.: 20" />
        </Field>
      </div>
      <Field id="deadline" label="Pedidos até" optional error={err.deadline} hint="Depois desse dia ninguém mais entra.">
        <Input id="deadline" name="deadline" type="date" defaultValue={initial.deadline} />
      </Field>
      <Field id="pickup_info" label="Entrega" optional error={err.pickup_info}>
        <Input id="pickup_info" name="pickup_info" defaultValue={initial.pickupInfo} maxLength={300} placeholder="Ex.: Entrego na faculdade, sala 3" />
      </Field>
      <Field id="payment_info" label="Pagamento" optional error={err.payment_info} hint="O portal não recebe dinheiro: combine com a turma.">
        <Input id="payment_info" name="payment_info" defaultValue={initial.paymentInfo} maxLength={300} placeholder="Ex.: 50% no pedido, resto na entrega" />
      </Field>
      <PhotoPicker userId={userId} bucket="board" initialUrl={initial.photoUrl} />
      <FormMessage state={state.ok ? {} : state} />
      <SubmitButton pending={pending} pendingText="Salvando…" variant="brand" size="lg">
        {initial.id ? "Salvar alterações" : "Abrir compra"}
      </SubmitButton>
    </form>
  );
}
