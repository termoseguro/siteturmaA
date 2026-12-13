"use client";

import { startTransition, useEffect, useState, useTransition, type FormEvent, type ReactNode } from "react";
import { CheckCircle2, Hourglass, Loader2, LogOut, Undo2 } from "lucide-react";

import { useIdempotentAction } from "@/components/admin/use-idempotent-action";
import { PhotoPicker } from "@/components/classifieds/photo-picker";
import { Field } from "@/components/forms/field";
import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PaySteps } from "@/components/funds/pay-steps";
import { money } from "@/lib/funds";
import { toast } from "@/lib/toast";
import { joinFund, reportPayment, undoReport } from "@/server/actions/funds";

const NETWORK_ERROR = "Não foi possível salvar. Confira sua internet e tente de novo.";

/** O que a turma vê e o que fica só com a representação (confere com o RLS e o histórico). */
const PRIVACY =
  "Seu nome aparece na lista de participantes e, quando você paga, o valor entra no histórico da prestação de contas. O comprovante, só você e a representação veem.";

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
  payBox,
}: {
  fundId: string;
  userId: string;
  mine: Mine;
  open: boolean;
  freeAmount: boolean;
  currency: string;
  hasPix: boolean;
  proofUrl: string | null;
  /** Pix / outra forma de pagar: aparece entre os passos e o "Já paguei" (passo 2). */
  payBox?: ReactNode;
}) {
  const [busy, startBusy] = useTransition();
  const [state, action, pending] = useIdempotentAction(reportPayment);
  const [editing, setEditing] = useState(false);
  // Confirmação em dois toques para o que apaga o comprovante.
  const [confirming, setConfirming] = useState<"undo" | "leave" | null>(null);
  const [method, setMethod] = useState<"pix" | "outro">(mine?.method ?? (hasPix ? "pix" : "outro"));
  const err = state.fieldErrors ?? {};
  const amountLabel = (v: number | null) => money(v, currency);
  const spin = <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden />;

  useEffect(() => {
    if (state.ok) toast.success(state.message ?? "Aviso enviado. Quando a representação conferir, seu nome fica como pago.");
  }, [state]);

  function run(fn: () => Promise<{ ok?: boolean; message?: string }>, success: string) {
    startBusy(async () => {
      try {
        const res = await fn();
        if (res.ok) toast.success(success);
        else toast.error(res.message ?? NETWORK_ERROR);
      } catch {
        toast.error(NETWORK_ERROR);
      }
      setConfirming(null);
    });
  }

  /** Botão que pede um segundo toque antes de apagar o aviso/comprovante. */
  function confirmable(kind: "undo" | "leave", label: string, confirmLabel: string, onConfirm: () => void) {
    const Icon = kind === "undo" ? Undo2 : LogOut;
    if (confirming !== kind) {
      return (
        <Button type="button" variant="ghost" size={kind === "undo" ? "sm" : "default"} disabled={busy} onClick={() => setConfirming(kind)}>
          <Icon aria-hidden /> {label}
        </Button>
      );
    }
    return (
      <span className="inline-flex flex-wrap items-center gap-1" role="group" aria-label={confirmLabel}>
        <Button type="button" variant="destructive" size={kind === "undo" ? "sm" : "default"} disabled={busy} onClick={onConfirm}>
          {busy ? spin : <Icon aria-hidden />} {confirmLabel}
        </Button>
        <Button type="button" variant="ghost" size={kind === "undo" ? "sm" : "default"} disabled={busy} onClick={() => setConfirming(null)}>
          Voltar
        </Button>
      </span>
    );
  }

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(() => action(formData));
    setEditing(false);
  }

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
      <section aria-labelledby="participar" className="surface squircle flex flex-col gap-4 rounded-3xl p-5">
        <h2 id="participar" className="text-lg font-bold tracking-[-0.02em]">
          Como participar
        </h2>
        <PaySteps current={0} hasPix={hasPix} />
        <Button
          variant="brand"
          size="lg"
          disabled={busy}
          onClick={() =>
            run(
              () => joinFund(fundId),
              hasPix ? "Você entrou na vaquinha. Agora é só pagar pelo Pix." : "Você entrou na vaquinha. Agora é só pagar e avisar aqui.",
            )
          }
        >
          {busy ? spin : null} Quero participar
        </Button>
        <p className="text-muted-foreground text-xs text-pretty">{PRIVACY}</p>
      </section>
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
        {confirming === "undo" && proofUrl ? (
          <p className="text-muted-foreground text-xs">Seu comprovante também será apagado.</p>
        ) : null}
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
            {confirmable("undo", "Ainda não paguei", "Sim, apagar meu aviso", () =>
              run(() => undoReport(fundId), "Aviso apagado. Você continua na vaquinha e pode avisar de novo quando pagar."),
            )}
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

  const form = (
    <form onSubmit={onSubmit} className="surface squircle flex flex-col gap-4 rounded-3xl p-5">
      <div className="flex flex-col gap-0.5">
        <h2 className="text-lg font-bold tracking-[-0.02em]">{editing ? "Corrigir aviso" : "Já pagou? Avise aqui"}</h2>
        <p className="text-muted-foreground text-sm text-pretty">
          Em vez de mandar no grupo. O comprovante, só você e a representação veem.
        </p>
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
        <Input id="note" name="note" defaultValue={mine.note ?? ""} maxLength={200} placeholder={method === "outro" || !hasPix ? "Ex.: paguei em dinheiro para quem organiza" : "Ex.: paguei pela conta da minha mãe"} />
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
          confirmable("leave", "Sair da vaquinha", "Sim, sair", () => run(() => undoReport(fundId, true), "Você saiu da vaquinha."))
        )}
      </div>
    </form>
  );

  if (editing) return form;

  return (
    <>
      <section aria-labelledby="participar" className="surface squircle flex flex-col gap-4 rounded-3xl p-5">
        <h2 id="participar" className="text-lg font-bold tracking-[-0.02em]">
          Como participar
        </h2>
        <PaySteps current={1} hasPix={hasPix} />
        <p className="text-muted-foreground text-xs text-pretty">{PRIVACY}</p>
      </section>
      {payBox}
      {form}
    </>
  );
}
