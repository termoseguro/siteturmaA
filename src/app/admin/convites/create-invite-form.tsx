"use client";

import { useActionState } from "react";

import { Field } from "@/components/forms/field";
import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { initialActionState } from "@/lib/forms";
import { createInvite } from "@/server/actions/admin";

export function CreateInviteForm({ semesterId, groups }: { semesterId: string; groups: { id: string; name: string }[] }) {
  const [state, action] = useActionState(createInvite, initialActionState);
  const err = state.fieldErrors ?? {};
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-3">
      <input type="hidden" name="semester_id" value={semesterId} />
      <Field id="practical_group_id" label="Grupo (opcional)" hint="Fixa o grupo de quem usar" error={err.practical_group_id}>
        <NativeSelect id="practical_group_id" name="practical_group_id" defaultValue="">
          <option value="">Aluno escolhe</option>
          {groups.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <Field id="max_uses" label="Limite de usos" hint="Vazio = sem limite" error={err.max_uses}>
        <Input id="max_uses" name="max_uses" type="number" min={1} max={500} inputMode="numeric" />
      </Field>
      <Field id="expires_days" label="Validade (dias)" hint="Vazio = não expira" error={err.expires_days}>
        <Input id="expires_days" name="expires_days" type="number" min={1} max={365} defaultValue={7} inputMode="numeric" />
      </Field>
      <label className="flex items-center gap-2 text-sm sm:col-span-3">
        <input type="checkbox" name="auto_approve" defaultChecked className="accent-primary size-4" />
        Liberar acesso na hora (sem aprovação manual)
      </label>
      <div className="flex flex-col gap-2 sm:col-span-3">
        <FormMessage state={state} />
        <SubmitButton pendingText="Gerando...">Gerar código</SubmitButton>
      </div>
    </form>
  );
}
