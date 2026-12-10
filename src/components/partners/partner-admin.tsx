"use client";

import { startTransition, useEffect, useState, useTransition, type FormEvent } from "react";
import { Pencil, Trash2 } from "lucide-react";

import { useIdempotentAction } from "@/components/admin/use-idempotent-action";
import { PhotoPicker } from "@/components/classifieds/photo-picker";
import { CheckboxField } from "@/components/forms/checkbox-field";
import { Field } from "@/components/forms/field";
import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/lib/toast";
import { deletePartner, savePartner } from "@/server/actions/group-buys";

export type PartnerRow = {
  id: string;
  name: string;
  category: string;
  discount: string;
  description: string | null;
  how_to_use: string | null;
  coupon_code: string | null;
  address: string | null;
  url: string | null;
  instagram: string | null;
  valid_until: string | null;
  is_active: boolean;
  logoUrl: string | null;
};

function PartnerForm({ userId, partner, onDone }: { userId: string; partner?: PartnerRow; onDone: () => void }) {
  const [state, action, pending] = useIdempotentAction(savePartner);
  const err = state.fieldErrors ?? {};
  const p = partner?.id ?? "novo";

  useEffect(() => {
    if (state.ok) {
      toast.success(state.message ?? "Salvo.");
      onDone();
    }
  }, [state, onDone]);

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(() => action(formData));
  }

  const text = (name: keyof PartnerRow, label: string, opts: { optional?: boolean; placeholder?: string; max?: number; hint?: string } = {}) => (
    <Field id={`${p}-${name}`} label={label} optional={opts.optional} error={err[name]} hint={opts.hint}>
      <Input
        id={`${p}-${name}`}
        name={name}
        defaultValue={(partner?.[name] as string | null) ?? ""}
        maxLength={opts.max}
        placeholder={opts.placeholder}
        required={!opts.optional}
      />
    </Field>
  );

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      {partner ? <input type="hidden" name="id" value={partner.id} /> : null}
      {text("name", "Nome", { max: 80, placeholder: "Ex.: Copiadora Central" })}
      {text("category", "Categoria", { max: 40, placeholder: "Ex.: Copiadora, Cafeteria, Academia" })}
      {text("discount", "Benefício", { max: 120, placeholder: "Ex.: 15% em impressões" })}
      <Field id={`${p}-description`} label="Descrição" optional error={err.description}>
        <Textarea id={`${p}-description`} name="description" defaultValue={partner?.description ?? ""} rows={2} maxLength={500} />
      </Field>
      <Field id={`${p}-how_to_use`} label="Como usar" optional error={err.how_to_use}>
        <Textarea id={`${p}-how_to_use`} name="how_to_use" defaultValue={partner?.how_to_use ?? ""} rows={2} maxLength={500} placeholder="Ex.: mostre o portal aberto no celular no caixa" />
      </Field>
      {text("coupon_code", "Cupom", { optional: true, max: 40 })}
      {text("address", "Endereço", { optional: true, max: 200, hint: "Vira link para o mapa." })}
      {text("url", "Site", { optional: true, max: 300 })}
      {text("instagram", "Instagram", { optional: true, max: 60 })}
      <Field id={`${p}-valid_until`} label="Válido até" optional error={err.valid_until}>
        <Input id={`${p}-valid_until`} name="valid_until" type="date" defaultValue={partner?.valid_until ?? ""} />
      </Field>
      <PhotoPicker userId={userId} bucket="partners" initialUrl={partner?.logoUrl} />
      <CheckboxField id={`${p}-active`} name="is_active" defaultChecked={partner ? partner.is_active : true} label="Visível para a turma" />
      <FormMessage state={state.ok ? {} : state} />
      <SubmitButton pending={pending} pendingText="Salvando…" className="self-start">
        {partner ? "Salvar" : "Cadastrar parceiro"}
      </SubmitButton>
    </form>
  );
}

export function PartnerAdminList({ userId, partners }: { userId: string; partners: PartnerRow[] }) {
  const [editing, setEditing] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<string | null>(null);
  const [pending, startAction] = useTransition();

  return (
    <div className="flex flex-col gap-4">
      {editing === "novo" ? (
        <div className="surface squircle flex flex-col gap-3 rounded-2xl p-5">
          <p className="font-bold">Novo parceiro</p>
          <PartnerForm userId={userId} onDone={() => setEditing(null)} />
          <Button variant="ghost" className="self-start" onClick={() => setEditing(null)}>
            Fechar
          </Button>
        </div>
      ) : (
        <Button className="self-start" onClick={() => setEditing("novo")}>
          Novo parceiro
        </Button>
      )}
      <ul className="flex flex-col gap-3">
        {partners.map((p) => (
          <li key={p.id} className="squircle bg-card flex flex-col gap-3 rounded-2xl border p-4">
            {editing === p.id ? (
              <PartnerForm userId={userId} partner={p} onDone={() => setEditing(null)} />
            ) : (
              <div className="flex flex-col gap-1">
                <div className="flex items-center gap-2">
                  <p className="font-bold">{p.name}</p>
                  {!p.is_active ? <Badge variant="muted">Oculto</Badge> : null}
                </div>
                <p className="text-primary text-sm font-semibold">{p.discount}</p>
                <p className="text-muted-foreground text-xs">{p.category}</p>
              </div>
            )}
            <div className="flex gap-1.5">
              <Button size="sm" variant="ghost" onClick={() => setEditing(editing === p.id ? null : p.id)}>
                <Pencil aria-hidden /> {editing === p.id ? "Cancelar" : "Editar"}
              </Button>
              {confirm === p.id ? (
                <Button
                  size="sm"
                  variant="destructive"
                  disabled={pending}
                  onClick={() =>
                    startAction(async () => {
                      const res = await deletePartner(p.id);
                      if (res.ok) toast.success(res.message ?? "Excluído.");
                      else toast.error(res.message ?? "Não deu certo.");
                      setConfirm(null);
                    })
                  }
                >
                  <Trash2 aria-hidden /> Confirmar exclusão
                </Button>
              ) : (
                <Button size="sm" variant="ghost" className="text-destructive" onClick={() => setConfirm(p.id)}>
                  <Trash2 aria-hidden /> Excluir
                </Button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
