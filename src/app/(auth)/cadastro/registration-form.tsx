"use client";

import { useActionState } from "react";

import { Field } from "@/components/forms/field";
import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { AvatarUpload } from "@/components/students/avatar-upload";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { initialActionState } from "@/lib/forms";
import { completeRegistration } from "@/server/actions/onboarding";

type Group = { id: string; name: string };

export function RegistrationForm({
  userId,
  defaultName,
  googleAvatarUrl,
  groups,
}: {
  userId: string;
  defaultName: string;
  googleAvatarUrl: string | null;
  groups: Group[];
}) {
  const [state, action] = useActionState(completeRegistration, initialActionState);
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

      <Field id="phone" label="WhatsApp" hint="Com DDD. Usado pelo bot e pelo carômetro." error={err.phone}>
        <Input id="phone" name="phone" type="tel" inputMode="tel" autoComplete="tel-national" placeholder="(11) 99999-9999" required aria-invalid={!!err.phone} />
      </Field>

      <Field id="birth_date" label="Data de nascimento" hint="A turma vê só o dia e o mês." error={err.birth_date}>
        <Input id="birth_date" name="birth_date" type="date" autoComplete="bday" required aria-invalid={!!err.birth_date} />
      </Field>

      <Field id="practical_group_id" label="Grupo prático" error={err.practical_group_id}>
        <NativeSelect id="practical_group_id" name="practical_group_id" defaultValue="" required aria-invalid={!!err.practical_group_id}>
          <option value="" disabled>
            Escolha...
          </option>
          {groups.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </NativeSelect>
      </Field>

      <Field id="neighborhood" label="Bairro (opcional)" hint="Ajuda a combinar caronas." error={err.neighborhood}>
        <Input id="neighborhood" name="neighborhood" autoComplete="address-level3" />
      </Field>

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
