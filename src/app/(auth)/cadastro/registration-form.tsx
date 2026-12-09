"use client";

import { useActionState, useState } from "react";

import { Field } from "@/components/forms/field";
import { FormMessage } from "@/components/forms/form-message";
import { PhoneInput } from "@/components/forms/phone-input";
import { SubmitButton } from "@/components/forms/submit-button";
import { AvatarUpload } from "@/components/students/avatar-upload";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { BRIDGE_CITY, CITIES } from "@/lib/cities";
import { initialActionState } from "@/lib/forms";
import { completeRegistration } from "@/server/actions/onboarding";

export function RegistrationForm({
  userId,
  defaultName,
  googleAvatarUrl,
}: {
  userId: string;
  defaultName: string;
  googleAvatarUrl: string | null;
}) {
  const [state, action] = useActionState(completeRegistration, initialActionState);
  const [city, setCity] = useState("");
  const err = state.fieldErrors ?? {};

  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <AvatarUpload userId={userId} initialUrl={googleAvatarUrl} />

      <Field id="full_name" label="Nome completo" error={err.full_name}>
        <Input id="full_name" name="full_name" defaultValue={defaultName} autoComplete="name" required aria-invalid={!!err.full_name} />
      </Field>

      <Field id="display_name" label="Como prefere ser chamado (opcional)" error={err.display_name}>
        <Input id="display_name" name="display_name" autoComplete="nickname" placeholder="Ex.: Rafa" />
      </Field>

      <Field id="phone" label="WhatsApp" hint="Escolha o país e digite o número. O bot usa este número." error={err.phone}>
        <PhoneInput id="phone" invalid={!!err.phone} />
      </Field>

      <Field id="birth_date" label="Data de nascimento" hint="A turma vê só o dia e o mês." error={err.birth_date}>
        <Input id="birth_date" name="birth_date" type="date" autoComplete="bday" required aria-invalid={!!err.birth_date} />
      </Field>

      <Field id="city" label="Cidade onde mora" hint="Ajuda a organizar caronas e avisos de trânsito na ponte." error={err.city}>
        <NativeSelect id="city" name="city" value={city} onChange={(e) => setCity(e.target.value)} required aria-invalid={!!err.city}>
          <option value="" disabled>
            Escolha...
          </option>
          {CITIES.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </NativeSelect>
      </Field>

      {city === BRIDGE_CITY ? (
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" name="carpool" className="accent-primary mt-0.5 size-4" />
          <span>
            Quero dividir carona para atravessar a ponte
            <span className="text-muted-foreground block text-xs">Depois mostramos quem também marcou, para vocês combinarem.</span>
          </span>
        </label>
      ) : null}

      <Field id="invite_code" label="Código de convite (opcional)" hint="Se o delegado te passou um código, o acesso é liberado na hora." error={err.invite_code}>
        <Input id="invite_code" name="invite_code" autoCapitalize="characters" className="uppercase" aria-invalid={!!err.invite_code} />
      </Field>

      <label className="flex items-start gap-3 text-sm">
        <input type="checkbox" name="is_tutor" className="accent-primary mt-0.5 size-4" />
        <span>Sou monitor(a) de alguma matéria</span>
      </label>

      <label className="flex items-start gap-3 text-sm">
        <input type="checkbox" name="hide_contact" className="accent-primary mt-0.5 size-4" />
        <span>
          Esconder meu telefone e e-mail dos colegas
          <span className="text-muted-foreground block text-xs">O delegado continua vendo. Dá para mudar depois.</span>
        </span>
      </label>

      <label className="bg-muted/50 flex items-start gap-3 rounded-md p-3 text-sm">
        <input type="checkbox" name="consent" className="accent-primary mt-0.5 size-4" required aria-invalid={!!err.consent} />
        <span>
          Autorizo o uso dos meus dados para a organização da turma (avisos, carômetro, aniversários e bot). Telefone,
          e-mail e data de nascimento nunca são enviados para serviços de IA. Posso pedir a exclusão a qualquer momento.
          {err.consent ? <span className="text-destructive mt-1 block text-xs">{err.consent}</span> : null}
        </span>
      </label>

      <FormMessage state={state} />
      <SubmitButton size="lg" pendingText="Salvando...">
        Concluir cadastro
      </SubmitButton>
    </form>
  );
}
