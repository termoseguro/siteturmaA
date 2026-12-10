"use client";

import { CheckboxField } from "@/components/forms/checkbox-field";
import { Field } from "@/components/forms/field";
import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { CopyButton } from "@/components/admin/copy-button";
import { useIdempotentAction } from "@/components/admin/use-idempotent-action";
import { createInvite } from "@/server/actions/admin";

export function CreateInviteForm({
  semesterId,
  groups,
  signupUrl,
}: {
  semesterId: string;
  groups: { id: string; name: string }[];
  signupUrl: string;
}) {
  // Chave de idempotência: clique duplo não gera dois códigos.
  const [state, action] = useIdempotentAction(createInvite);
  const err = state.fieldErrors ?? {};
  const code = state.ok ? state.message?.match(/([A-Z2-9]{6,32})$/)?.[1] : undefined;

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
      <CheckboxField
        id="auto_approve"
        name="auto_approve"
        defaultChecked
        label="Liberar acesso na hora"
        description="Quem usar o código entra sem esperar aprovação manual."
        className="sm:col-span-3"
      />
      <div className="flex flex-col gap-2 sm:col-span-3">
        {code ? (
          <div
            role="status"
            className="bg-brand-soft squircle flex flex-col gap-3 rounded-xl p-4 sm:flex-row sm:items-center"
          >
            <div className="flex-1">
              <p className="text-muted-foreground text-sm font-semibold">Convite pronto</p>
              <p className="font-mono text-2xl font-bold tracking-[0.12em]">{code}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <CopyButton text={code} label="Código" toastTitle="Código copiado" />
              <CopyButton
                text={`Pessoal, o portal da turma está no ar! Cadastre-se em ${signupUrl} com o código ${code}`}
                label="Mensagem para o grupo"
                toastTitle="Mensagem copiada — cole no WhatsApp"
                variant="default"
              />
            </div>
          </div>
        ) : (
          <FormMessage state={state} />
        )}
        <SubmitButton size="lg" pendingText="Gerando...">
          Gerar código
        </SubmitButton>
      </div>
    </form>
  );
}
