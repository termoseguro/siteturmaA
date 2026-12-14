"use client";

import { startTransition, useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

import { useIdempotentAction } from "@/components/admin/use-idempotent-action";
import { CheckboxField } from "@/components/forms/checkbox-field";
import { Field } from "@/components/forms/field";
import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { CURRENCIES, type Currency } from "@/lib/funds";
import { toast } from "@/lib/toast";
import { saveFund } from "@/server/actions/funds";

export type FundFormValues = {
  id?: string;
  title: string;
  description: string;
  amountPerPerson: string;
  currency: Currency;
  goal: string;
  pixKey: string;
  pixName: string;
  pixCity: string;
  otherPayment: string;
  deadline: string; // AAAA-MM-DD
  uniqueCents: boolean;
};

export function FundForm({ initial, doneHref }: { initial: FundFormValues; doneHref: string }) {
  const router = useRouter();
  const [state, action, pending] = useIdempotentAction(saveFund);
  const [currency, setCurrency] = useState<Currency>(initial.currency);
  const err = state.fieldErrors ?? {};

  useEffect(() => {
    if (state.ok) {
      toast.success(state.message ?? "Vaquinha salva.");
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
      <Field id="title" label="Para que é a vaquinha" error={err.title}>
        <Input id="title" name="title" defaultValue={initial.title} maxLength={100} required placeholder="Ex.: Cesta de presente para a professora Ana" />
      </Field>
      <Field id="description" label="Detalhes" optional error={err.description} hint="O que vai ser comprado, quando e o que acontece com o troco.">
        <Textarea id="description" name="description" defaultValue={initial.description} rows={4} maxLength={2000} />
      </Field>

      <div className="grid grid-cols-2 gap-3">
        <Field id="currency" label="Moeda" error={err.currency}>
          <NativeSelect id="currency" name="currency" value={currency} onChange={(e) => setCurrency(e.target.value as Currency)}>
            {CURRENCIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field id="amount_per_person" label="Valor por pessoa" optional error={err.amount_per_person} hint="Vazio = cada um dá quanto quiser.">
          <Input id="amount_per_person" name="amount_per_person" defaultValue={initial.amountPerPerson} inputMode="decimal" placeholder="Ex.: 10" />
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field id="goal" label="Meta" optional error={err.goal} hint="Quanto precisa juntar.">
          <Input id="goal" name="goal" defaultValue={initial.goal} inputMode="decimal" placeholder="Ex.: 300" />
        </Field>
        <Field id="deadline" label="Pagar até" optional error={err.deadline}>
          <Input id="deadline" name="deadline" type="date" defaultValue={initial.deadline} />
        </Field>
      </div>

      <fieldset className="surface squircle flex flex-col gap-4 rounded-3xl p-4">
        <legend className="px-1 text-sm font-bold">Como pagar</legend>
        {currency === "BRL" ? (
          <>
            <p className="text-muted-foreground text-xs text-pretty">
              O portal gera o QR Code e o “copia e cola” com o valor. O dinheiro vai direto para essa chave: o portal nunca recebe nada.
              Prefira a <strong>chave aleatória</strong>, que não expõe CPF nem telefone. Só alunos aprovados veem a chave.
            </p>
            <Field id="pix_key" label="Chave Pix" optional error={err.pix_key}>
              <Input id="pix_key" name="pix_key" defaultValue={initial.pixKey} maxLength={77} autoComplete="off" spellCheck={false} placeholder="Chave aleatória, e-mail, CPF ou +55…" />
            </Field>
            <div className="grid grid-cols-[1fr_9rem] gap-3">
              <Field id="pix_name" label="Nome de quem recebe" error={err.pix_name} hint="Como aparece no banco.">
                <Input id="pix_name" name="pix_name" defaultValue={initial.pixName} maxLength={60} />
              </Field>
              <Field id="pix_city" label="Cidade" optional error={err.pix_city}>
                <Input id="pix_city" name="pix_city" defaultValue={initial.pixCity} maxLength={40} placeholder="Foz do Iguaçu" />
              </Field>
            </div>
          </>
        ) : null}
        {currency !== "PYG" ? (
          <CheckboxField
            id="unique_cents"
            name="unique_cents"
            defaultChecked={initial.uniqueCents}
            label="Centavos de identificação"
            description="Cada pessoa paga o valor com centavos só dela (ex.: R$ 50,37). Assim, ao subir o extrato do banco em Prestação de contas, o portal mostra quem pagou. Só vale com valor por pessoa."
          />
        ) : null}
        {currency !== "BRL" ? (
          <p className="text-muted-foreground text-xs">Pix só funciona em reais. Explique abaixo como pagar (dinheiro em mãos, transferência no Paraguai…).</p>
        ) : null}
        <Field id="other_payment" label={currency === "BRL" ? "Outra forma de pagar" : "Como pagar"} optional={currency === "BRL"} error={err.other_payment}>
          <Input id="other_payment" name="other_payment" defaultValue={initial.otherPayment} maxLength={300} placeholder="Ex.: Dinheiro ou guarani em mãos com o Rafael, no intervalo" />
        </Field>
      </fieldset>

      <FormMessage state={state.ok ? {} : state} />
      <SubmitButton pending={pending} pendingText="Salvando…" variant="brand" size="lg">
        {initial.id ? "Salvar alterações" : "Abrir vaquinha"}
      </SubmitButton>
    </form>
  );
}
