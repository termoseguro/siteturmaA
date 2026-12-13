"use client";

import { useRef, useState, useTransition } from "react";
import { ArrowDown, ArrowUp, Loader2, Pencil, Plus, Trash2 } from "lucide-react";

import { useIdempotentAction } from "@/components/admin/use-idempotent-action";
import { Field } from "@/components/forms/field";
import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { FEE_CURRENCIES, FEE_CURRENCY_LABEL, type FeePreset } from "@/lib/fronteira/fees";
import { formatBRL, formatPYG, formatUSD } from "@/lib/fronteira/format";
import { toast } from "@/lib/toast";
import { deleteFeePreset, moveFeePreset, saveFeePreset } from "@/server/actions/fees";

const FORMAT = { PYG: formatPYG, BRL: formatBRL, USD: formatUSD } as const;

/** Formulário (novo/editar) + lista dos valores da faculdade. */
export function FeeEditor({ presets }: { presets: FeePreset[] }) {
  const [editing, setEditing] = useState<FeePreset | null>(null);
  const [state, formAction] = useIdempotentAction(saveFeePreset);
  const [pending, startTransition] = useTransition();
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  // Salvou: limpa o formulário (remonta com outra key) e volta para "novo".
  const [seenState, setSeenState] = useState(state);
  const [formKey, setFormKey] = useState(0);
  if (state !== seenState) {
    setSeenState(state);
    if (state.ok) {
      setEditing(null);
      setFormKey((k) => k + 1);
    }
  }

  function run(fn: () => Promise<{ ok?: boolean; message?: string }>) {
    startTransition(async () => {
      const res = await fn();
      if (!res.ok) toast.error(res.message ?? "Não deu certo. Tente de novo.");
      else if (res.message) toast.success(res.message);
      setConfirmId(null);
    });
  }

  const err = state.fieldErrors ?? {};

  return (
    <div className="flex flex-col gap-6">
      <form
        ref={formRef}
        key={`${editing?.id ?? "novo"}-${formKey}`}
        action={formAction}
        className="surface squircle flex flex-col gap-4 rounded-2xl p-4"
        aria-label={editing ? `Editar ${editing.label}` : "Novo valor"}
      >
        <h2 className="text-base font-bold">{editing ? `Editar "${editing.label}"` : "Novo valor"}</h2>
        <input type="hidden" name="id" value={editing?.id ?? ""} />
        <Field id="fee-label" label="Nome" error={err.label} hint='Ex.: "Mensalidade", "Prova de recuperação", "Prova final".'>
          <Input id="fee-label" name="label" defaultValue={editing?.label} maxLength={60} required />
        </Field>
        <div className="grid grid-cols-[1fr_auto] gap-3">
          <Field id="fee-amount" label="Valor" error={err.amount}>
            <Input
              id="fee-amount"
              name="amount"
              inputMode="decimal"
              defaultValue={editing ? String(editing.amount).replace(".", ",") : ""}
              placeholder="2.290.000"
              required
              data-numeric
            />
          </Field>
          <Field id="fee-currency" label="Moeda" error={err.currency}>
            <NativeSelect id="fee-currency" name="currency" defaultValue={editing?.currency ?? "PYG"}>
              {FEE_CURRENCIES.map((c) => (
                <option key={c} value={c}>
                  {FEE_CURRENCY_LABEL[c]}
                </option>
              ))}
            </NativeSelect>
          </Field>
        </div>
        <Field id="fee-note" label="Observação" optional error={err.note} hint="Aparece pequeno, embaixo do botão. Ex.: tabela 2026.">
          <Input id="fee-note" name="note" defaultValue={editing?.note ?? ""} maxLength={200} />
        </Field>
        <FormMessage state={state} />
        <div className="flex flex-wrap gap-2">
          <SubmitButton pendingText="Salvando…">
            {editing ? "Salvar alterações" : (
              <>
                <Plus aria-hidden /> Adicionar
              </>
            )}
          </SubmitButton>
          {editing ? (
            <Button type="button" variant="ghost" onClick={() => setEditing(null)}>
              Cancelar
            </Button>
          ) : null}
        </div>
      </form>

      {presets.length === 0 ? (
        <p className="text-muted-foreground px-1 text-sm">Nenhum valor cadastrado ainda.</p>
      ) : (
        <ul className="surface squircle flex flex-col overflow-hidden rounded-2xl" aria-busy={pending || undefined}>
          {presets.map((p, i) => (
            <li key={p.id} className="flex flex-col gap-1 py-2.5 pr-2 pl-4 not-first:border-t sm:flex-row sm:items-center sm:gap-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{p.label}</p>
                <p className="text-muted-foreground text-xs">
                  <span data-numeric className="text-foreground font-semibold">
                    {FORMAT[p.currency](p.amount)}
                  </span>
                  {p.note ? ` · ${p.note}` : ""}
                </p>
              </div>
              {confirmId === p.id ? (
                <div className="flex items-center gap-1.5">
                  <Button size="sm" variant="destructive" disabled={pending} onClick={() => run(() => deleteFeePreset(p.id))}>
                    {pending ? <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden /> : <Trash2 aria-hidden />}
                    Excluir
                  </Button>
                  <Button size="sm" variant="ghost" disabled={pending} onClick={() => setConfirmId(null)}>
                    Voltar
                  </Button>
                </div>
              ) : (
                <div className="-ml-2 flex items-center sm:ml-0">
                  <Button size="icon" variant="ghost" disabled={pending || i === 0} onClick={() => run(() => moveFeePreset(p.id, "up"))} aria-label={`Subir ${p.label}`}>
                    <ArrowUp aria-hidden />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    disabled={pending || i === presets.length - 1}
                    onClick={() => run(() => moveFeePreset(p.id, "down"))}
                    aria-label={`Descer ${p.label}`}
                  >
                    <ArrowDown aria-hidden />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => {
                      setEditing(p);
                      formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
                    }}
                    aria-label={`Editar ${p.label}`}
                  >
                    <Pencil aria-hidden />
                  </Button>
                  <Button size="icon" variant="ghost" onClick={() => setConfirmId(p.id)} aria-label={`Excluir ${p.label}`}>
                    <Trash2 aria-hidden />
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
