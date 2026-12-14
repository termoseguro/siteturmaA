"use client";

import { startTransition, useEffect, useState, useTransition, type FormEvent } from "react";
import { ArrowDownLeft, ArrowUpRight, Ban, Check, EyeOff, Loader2, Plus, RotateCcw, Upload } from "lucide-react";

import { useIdempotentAction } from "@/components/admin/use-idempotent-action";
import { PhotoPicker } from "@/components/classifieds/photo-picker";
import { Field } from "@/components/forms/field";
import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { CASH_CATEGORIES } from "@/lib/cash";
import { CURRENCIES } from "@/lib/funds";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { addCashEntry, confirmFromStatement, importStatement, setLineIgnored, voidCashEntry } from "@/server/actions/cash";

type Result = { ok?: boolean; message?: string };
const NETWORK_ERROR = "Não foi possível salvar. Confira sua internet e tente de novo.";
const spin = <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden />;

function useRun() {
  const [pending, start] = useTransition();
  function run(fn: () => Promise<Result>, after?: () => void) {
    start(async () => {
      try {
        const res = await fn();
        if (res.ok) {
          toast.success(res.message ?? "Alteração salva.");
          after?.();
        } else toast.error(res.message ?? NETWORK_ERROR);
      } catch {
        toast.error(NETWORK_ERROR);
      }
    });
  }
  return [pending, run] as const;
}

export type EntryPrefill = {
  direction: "in" | "out";
  amount: string;
  occurredOn: string;
  description: string;
  statementLineId: string;
};

/** Lançar entrada ou saída no caixa da turma (com foto do comprovante). */
export function CashEntryForm({
  userId,
  funds,
  prefill,
  buttonLabel = "Lançar movimentação",
  buttonVariant = "brand",
}: {
  userId: string;
  funds: { id: string; title: string }[];
  prefill?: EntryPrefill;
  buttonLabel?: string;
  buttonVariant?: "brand" | "outline";
}) {
  const [state, action, pending] = useIdempotentAction(addCashEntry);
  const [open, setOpen] = useState(false);
  const [direction, setDirection] = useState<"in" | "out">(prefill?.direction ?? "in");
  const [seen, setSeen] = useState(state);
  const err = state.fieldErrors ?? {};

  if (seen !== state) {
    setSeen(state);
    if (state.ok) setOpen(false);
  }
  useEffect(() => {
    if (state.ok) toast.success(state.message ?? "Lançado na prestação de contas.");
  }, [state]);

  if (!open) {
    return (
      <Button variant={buttonVariant} size={prefill ? "sm" : "default"} className="self-start" onClick={() => setOpen(true)}>
        <Plus aria-hidden /> {buttonLabel}
      </Button>
    );
  }

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(() => action(formData));
  }

  const id = (k: string) => `${prefill?.statementLineId ?? "new"}-${k}`;

  return (
    <form onSubmit={onSubmit} className="surface squircle flex w-full flex-col gap-4 rounded-2xl p-4">
      {prefill ? <input type="hidden" name="statement_line_id" value={prefill.statementLineId} /> : null}
      <input type="hidden" name="direction" value={direction} />
      <div role="radiogroup" aria-label="Tipo de movimentação" className="bg-muted grid grid-cols-2 gap-1 rounded-xl p-1">
        {(
          [
            ["in", "Entrou dinheiro", ArrowDownLeft],
            ["out", "Saiu dinheiro", ArrowUpRight],
          ] as const
        ).map(([value, label, Icon]) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={direction === value}
            onClick={() => setDirection(value)}
            className={cn(
              "focus-visible:ring-ring/40 flex min-h-11 items-center justify-center gap-1.5 rounded-lg text-sm font-semibold outline-none focus-visible:ring-[3px]",
              direction === value
                ? value === "in"
                  ? "bg-card text-success shadow-card"
                  : "bg-card text-highlight shadow-card"
                : "text-muted-foreground",
            )}
          >
            <Icon className="size-4" aria-hidden /> {label}
          </button>
        ))}
      </div>
      <Field id={id("description")} label={direction === "in" ? "De onde veio" : "Com o que foi gasto"} error={err.description}>
        <Input
          id={id("description")}
          name="description"
          maxLength={200}
          required
          defaultValue={prefill?.description.slice(0, 200)}
          placeholder={direction === "in" ? "Ex.: Troco da vaquinha do Dia do Médico" : "Ex.: Bolo da festa de fim de semestre"}
        />
      </Field>
      <div className="grid grid-cols-[1fr_7rem] gap-3">
        <Field id={id("amount")} label="Valor" error={err.amount}>
          <Input id={id("amount")} name="amount" inputMode="decimal" required defaultValue={prefill?.amount} placeholder="0,00" />
        </Field>
        <Field id={id("currency")} label="Moeda">
          <NativeSelect id={id("currency")} name="currency" defaultValue="BRL">
            {CURRENCIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.value}
              </option>
            ))}
          </NativeSelect>
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field id={id("category")} label="Categoria" error={err.category}>
          <NativeSelect id={id("category")} name="category" defaultValue={direction === "in" ? "contribuicao" : "evento"}>
            {CASH_CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field id={id("occurred_on")} label="Data" optional error={err.occurred_on}>
          <Input id={id("occurred_on")} name="occurred_on" type="date" defaultValue={prefill?.occurredOn} />
        </Field>
      </div>
      {funds.length ? (
        <Field id={id("fund")} label="Ligada a uma vaquinha" optional hint="Ex.: o troco que sobrou e veio para o caixa.">
          <NativeSelect id={id("fund")} name="fund_id" defaultValue="">
            <option value="">Nenhuma</option>
            {funds.map((f) => (
              <option key={f.id} value={f.id}>
                {f.title}
              </option>
            ))}
          </NativeSelect>
        </Field>
      ) : null}
      <PhotoPicker userId={userId} bucket="funds" folder="caixa/expenses" label="Foto do comprovante ou nota" />
      <p className="text-muted-foreground text-xs text-pretty">
        A turma toda vê o lançamento e o comprovante. Depois de lançado ele não some: se errar, anule com o motivo e lance de novo.
      </p>
      <FormMessage state={state.ok ? {} : state} />
      <div className="flex gap-2">
        <SubmitButton pending={pending} pendingText="Lançando…">
          Lançar
        </SubmitButton>
        <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
          Voltar
        </Button>
      </div>
    </form>
  );
}

/** Anular lançamento: pede o motivo (fica visível para a turma). */
export function VoidEntryButton({ id, label }: { id: string; label: string }) {
  const [pending, run] = useRun();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  if (!open) {
    return (
      <Button size="icon" variant="ghost" onClick={() => setOpen(true)} aria-label={`Anular ${label}`}>
        <Ban aria-hidden />
      </Button>
    );
  }
  return (
    <div className="flex w-full flex-wrap items-end gap-2">
      <Field id={`void-${id}`} label="Por que anular?" className="min-w-48 flex-1">
        <Input id={`void-${id}`} value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} placeholder="Ex.: Lancei em dobro" />
      </Field>
      <Button variant="destructive" size="sm" disabled={pending || reason.trim().length < 3} onClick={() => run(() => voidCashEntry(id, reason), () => setOpen(false))}>
        {pending ? spin : <Ban aria-hidden />} Anular
      </Button>
      <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>
        Voltar
      </Button>
    </div>
  );
}

/** Subir o extrato do banco (CSV ou OFX). */
export function StatementImport() {
  const [state, action, pending] = useIdempotentAction(importStatement);
  const [fileName, setFileName] = useState("");
  const err = state.fieldErrors ?? {};

  useEffect(() => {
    if (state.ok) toast.success(state.message ?? "Extrato importado.");
  }, [state]);

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(() => action(formData));
  }

  return (
    <form onSubmit={onSubmit} className="surface squircle flex flex-col gap-3 rounded-3xl p-5">
      <div className="flex items-start gap-3">
        <span className="squircle bg-primary/12 text-primary grid size-11 shrink-0 place-items-center rounded-2xl">
          <Upload className="size-5" aria-hidden />
        </span>
        <div className="flex flex-col gap-0.5">
          <h2 className="text-base font-bold tracking-[-0.015em]">Subir extrato do banco</h2>
          <p className="text-muted-foreground text-sm text-pretty">
            No app ou site do banco, exporte o extrato em <strong>CSV</strong> ou <strong>OFX</strong> (serve qualquer banco). Pode subir o mesmo
            período de novo: o que já veio é ignorado.
          </p>
        </div>
      </div>
      <label
        htmlFor="statement-file"
        className={cn(
          "squircle hover:bg-accent focus-within:ring-ring/40 flex min-h-14 cursor-pointer items-center justify-center gap-2 rounded-2xl border px-4 text-sm font-semibold focus-within:ring-[3px]",
          err.file && "border-destructive",
        )}
      >
        <input
          id="statement-file"
          name="file"
          type="file"
          accept=".csv,.ofx,.txt,text/csv,application/x-ofx"
          className="sr-only"
          onChange={(e) => setFileName(e.target.files?.[0]?.name ?? "")}
          aria-invalid={err.file ? true : undefined}
          aria-describedby={err.file ? "statement-file-error" : undefined}
        />
        {fileName ? <span className="truncate">{fileName}</span> : <span className="text-primary">Escolher arquivo</span>}
      </label>
      {err.file ? (
        <p id="statement-file-error" className="text-destructive text-xs font-medium">
          {err.file}
        </p>
      ) : null}
      <SubmitButton pending={pending} pendingText="Lendo extrato…" disabled={!fileName} className="self-start">
        Ler extrato
      </SubmitButton>
      <p className="text-muted-foreground text-xs text-pretty">
        O extrato fica só com a representação: a turma vê apenas o que vocês confirmarem ou lançarem.
      </p>
    </form>
  );
}

export type LineCandidate = { fundId: string; studentId: string; label: string };

/** Ações numa entrada do extrato: confirmar pagamento sugerido, escolher outro, ou deixar de lado. */
export function StatementLineActions({ lineId, candidates }: { lineId: string; candidates: LineCandidate[] }) {
  const [pending, run] = useRun();
  const [choice, setChoice] = useState(candidates[0] ? `${candidates[0].fundId}:${candidates[0].studentId}` : "");
  if (!candidates.length) return null;
  const [fundId, studentId] = choice.split(":");
  return (
    <div className={cn("flex flex-wrap items-center gap-2", candidates.length > 1 && "w-full")}>
      {candidates.length > 1 ? (
        <NativeSelect aria-label="Quem pagou" value={choice} onChange={(e) => setChoice(e.target.value)} className="min-w-48 flex-1">
          {candidates.map((c) => (
            <option key={`${c.fundId}:${c.studentId}`} value={`${c.fundId}:${c.studentId}`}>
              {c.label}
            </option>
          ))}
        </NativeSelect>
      ) : null}
      <Button size="sm" disabled={pending} onClick={() => run(() => confirmFromStatement(lineId, fundId, studentId))}>
        {pending ? spin : <Check aria-hidden />} Confirmar pagamento
      </Button>
    </div>
  );
}

export function IgnoreLineButton({ lineId, ignored }: { lineId: string; ignored: boolean }) {
  const [pending, run] = useRun();
  return (
    <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => setLineIgnored(lineId, !ignored))}>
      {pending ? spin : ignored ? <RotateCcw aria-hidden /> : <EyeOff aria-hidden />} {ignored ? "Conferir de novo" : "Não é da turma"}
    </Button>
  );
}
