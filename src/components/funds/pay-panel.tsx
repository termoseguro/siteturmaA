"use client";

import { startTransition, useEffect, useState, useTransition, type FormEvent } from "react";
import { CheckCircle2, Hourglass, Loader2, LogOut, Undo2 } from "lucide-react";

import { useIdempotentAction } from "@/components/admin/use-idempotent-action";
import { PhotoPicker } from "@/components/classifieds/photo-picker";
import { Field } from "@/components/forms/field";
import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { money } from "@/lib/funds";
import { toast } from "@/lib/toast";
import { joinFund, reportPayment, undoReport } from "@/server/actions/funds";

type Mine = { status: "joined" | "reported" | "confirmed"; amount: number | null; method: "pix" | "outro" | null; note: string | null } | null;

/** O lado do aluno: entrar, avisar que pagou (com comprovante) e ver a confirmação. */
export function PayPanel({
  fundId,
  userId,
  mine,
  open,
  freeAmount,
  currency,
  hasPix,
  proofUrl,
}: {
  fundId: string;
  userId: string;
  mine: Mine;
  open: boolean;
  freeAmount: boolean;
  currency: string;
  hasPix: boolean;
  proofUrl: string | null;
}) {
  const [busy, startBusy] = useTransition();
  const [state, action, pending] = useIdempotentAction(reportPayment);
  const [editing, setEditing] = useState(false);
  const [method, setMethod] = useState<"pix" | "outro">(mine?.method ?? (hasPix ? "pix" : "outro"));
  const err = state.fieldErrors ?? {};
  const amountLabel = (v: number | null) => money(v, currency);

  useEffect(() => {
    if (state.ok) toast.success(state.message ?? "Enviado.");
  }, [state]);

  function run(fn: () => Promise<{ ok?: boolean; message?: string }>) {
    startBusy(async () => {
      const res = await fn();
      if (res.ok) toast.success(res.message ?? "Feito.");
      else toast.error(res.message ?? "Não deu certo.");
    });
  }

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(() => action(formData));
    setEditing(false);
  }

  const spin = <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden />;

  if (mine?.status === "confirmed") {
    return (
      <div className="bg-success/10 text-success flex items-start gap-3 rounded-2xl px-4 py-3.5">
        <CheckCircle2 className="mt-0.5 size-5 shrink-0" aria-hidden />
        <p className="text-sm font-medium">
          Pagamento confirmado{mine.amount ? ` (${amountLabel(mine.amount)})` : ""}. Obrigado! Acompanhe a prestação de contas aqui embaixo.
        </p>
      </div>
    );
  }

  if (!mine) {
    if (!open) return null;
    return (
      <div className="surface squircle flex flex-col gap-3 rounded-3xl p-5">
        <h2 className="text-lg font-bold tracking-[-0.02em]">Vai participar?</h2>
        <p className="text-muted-foreground text-sm text-pretty">
          Entre na lista, pague e toque em “Já paguei”. Sem mensagem no grupo: quem organiza confere e marca como pago.
        </p>
        <Button variant="brand" size="lg" disabled={busy} onClick={() => run(() => joinFund(fundId))}>
          {busy ? spin : null} Quero participar
        </Button>
      </div>
    );
  }

  if (mine.status === "reported" && !editing) {
    return (
      <div className="surface squircle flex flex-col gap-3 rounded-3xl p-5">
        <div className="flex items-start gap-3">
          <span className="bg-warning/14 text-warning grid size-10 shrink-0 place-items-center rounded-full">
            <Hourglass className="size-5" aria-hidden />
          </span>
          <div className="flex flex-col gap-0.5">
            <h2 className="font-bold">Aviso enviado</h2>
            <p className="text-muted-foreground text-sm text-pretty">
              Você avisou que pagou {amountLabel(mine.amount)}
              {mine.method === "outro" ? " (outra forma)" : " por Pix"}. Seu nome fica como pago assim que a representação conferir.
            </p>
          </div>
        </div>
        {proofUrl ? (
          <a href={proofUrl} target="_blank" rel="noopener noreferrer" className="text-primary text-sm font-semibold underline-offset-4 hover:underline">
            Ver meu comprovante
          </a>
        ) : null}
        {open ? (
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
              Corrigir aviso
            </Button>
            <Button variant="ghost" size="sm" disabled={busy} onClick={() => run(() => undoReport(fundId))}>
              {busy ? spin : <Undo2 aria-hidden />} Ainda não paguei
            </Button>
          </div>
        ) : null}
      </div>
    );
  }

  if (!open) {
    return (
      <p className="bg-muted text-muted-foreground rounded-2xl px-4 py-3 text-sm">
        A vaquinha foi encerrada sem o seu pagamento registrado. Se você pagou, fale com a representação.
      </p>
    );
  }

  return (
    <form onSubmit={onSubmit} className="surface squircle flex flex-col gap-4 rounded-3xl p-5">
      <div className="flex flex-col gap-0.5">
        <h2 className="text-lg font-bold tracking-[-0.02em]">Já pagou?</h2>
        <p className="text-muted-foreground text-sm">Avise aqui em vez de mandar no grupo. O comprovante só a representação vê.</p>
      </div>
      <input type="hidden" name="fund_id" value={fundId} />
      <input type="hidden" name="method" value={method} />
      {hasPix ? (
        <div role="radiogroup" aria-label="Como você pagou" className="bg-muted grid grid-cols-2 gap-1 rounded-xl p-1">
          {(["pix", "outro"] as const).map((m) => (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={method === m}
              onClick={() => setMethod(m)}
              className={
                method === m
                  ? "bg-card shadow-card rounded-lg py-2 text-sm font-semibold"
                  : "text-muted-foreground rounded-lg py-2 text-sm font-medium"
              }
            >
              {m === "pix" ? "Paguei por Pix" : "De outro jeito"}
            </button>
          ))}
        </div>
      ) : null}
      {freeAmount ? (
        <Field id="amount" label="Quanto você pagou" error={err.amount}>
          <Input id="amount" name="amount" inputMode="decimal" defaultValue={mine.amount ?? ""} required placeholder="Ex.: 20" />
        </Field>
      ) : null}
      <PhotoPicker userId={userId} bucket="funds" folder={`${fundId}/${userId}`} label="Comprovante" compact={false} />
      <Field id="note" label="Observação" optional error={err.note}>
        <Input id="note" name="note" defaultValue={mine.note ?? ""} maxLength={200} placeholder={method === "outro" ? "Ex.: paguei em dinheiro para o Rafael" : "Ex.: paguei pela conta da minha mãe"} />
      </Field>
      <FormMessage state={state.ok ? {} : state} />
      <div className="flex flex-wrap gap-2">
        <SubmitButton pending={pending} pendingText="Enviando…" variant="brand">
          <CheckCircle2 aria-hidden /> Já paguei
        </SubmitButton>
        {editing ? (
          <Button type="button" variant="ghost" onClick={() => setEditing(false)}>
            Voltar
          </Button>
        ) : (
          <Button type="button" variant="ghost" disabled={busy} onClick={() => run(() => undoReport(fundId, true))}>
            <LogOut aria-hidden /> Sair da vaquinha
          </Button>
        )}
      </div>
    </form>
  );
}
