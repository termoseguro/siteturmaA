"use client";

import { startTransition, useEffect, useState, useTransition, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Ban, Check, CheckCircle2, Loader2, Pencil, Plus, RotateCcw, Trash2, Undo2, UserPlus, X } from "lucide-react";

import { useIdempotentAction } from "@/components/admin/use-idempotent-action";
import { PhotoPicker } from "@/components/classifieds/photo-picker";
import { Field } from "@/components/forms/field";
import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { parseMoney } from "@/lib/funds";
import { toast } from "@/lib/toast";
import {
  addExpense,
  confirmPayment,
  deleteExpense,
  deleteFund,
  removeParticipant,
  setFundStatus,
  unconfirmPayment,
} from "@/server/actions/funds";

type Result = { ok?: boolean; message?: string };

function useRun() {
  const [pending, start] = useTransition();
  function run(fn: () => Promise<Result>, after?: () => void) {
    start(async () => {
      try {
        const res = await fn();
        if (res.ok) {
          toast.success(res.message ?? "Alteração salva.");
          after?.();
        } else toast.error(res.message ?? "Não foi possível salvar. Confira sua internet e tente de novo.");
      } catch {
        toast.error("Não foi possível salvar. Confira sua internet e tente de novo.");
      }
    });
  }
  return [pending, run] as const;
}

const spin = <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden />;

/** Encerrar (com recado de prestação de contas), cancelar, reabrir, editar, excluir. */
export function FundStatusActions({
  id,
  status,
  editHref,
  listHref,
  canDelete,
}: {
  id: string;
  status: "open" | "closed" | "canceled";
  editHref: string;
  listHref: string;
  canDelete: boolean;
}) {
  const router = useRouter();
  const [pending, run] = useRun();
  const [closing, setClosing] = useState<null | "closed" | "canceled">(null);
  const [note, setNote] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (closing) {
    return (
      <div className="surface squircle flex flex-col gap-3 rounded-2xl p-4">
        <Field
          id="closed_note"
          label={closing === "closed" ? "Recado de encerramento" : "Motivo do cancelamento"}
          optional
          hint={closing === "closed" ? "Ex.: Cesta entregue na sexta. Troco de R$ 12 vai para a próxima vaquinha." : "Ex.: Devolvi o Pix de todo mundo."}
        >
          <Textarea id="closed_note" rows={3} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
        <div className="flex flex-wrap gap-2">
          <Button
            variant={closing === "closed" ? "default" : "destructive"}
            disabled={pending}
            onClick={() => run(() => setFundStatus(id, closing, note), () => setClosing(null))}
          >
            {pending ? spin : null} {closing === "closed" ? "Encerrar vaquinha" : "Cancelar vaquinha"}
          </Button>
          <Button variant="ghost" onClick={() => setClosing(null)}>
            Voltar
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap gap-2" aria-busy={pending || undefined}>
      {status === "open" ? (
        <Button variant="outline" onClick={() => setClosing("closed")}>
          <CheckCircle2 aria-hidden /> Encerrar
        </Button>
      ) : (
        <Button variant="outline" disabled={pending} onClick={() => run(() => setFundStatus(id, "open"))}>
          {pending ? spin : <RotateCcw aria-hidden />} Reabrir
        </Button>
      )}
      <Button asChild variant="ghost">
        <Link href={editHref}>
          <Pencil aria-hidden /> Editar
        </Link>
      </Button>
      {status === "open" ? (
        <Button variant="ghost" onClick={() => setClosing("canceled")}>
          <Ban aria-hidden /> Cancelar
        </Button>
      ) : null}
      {canDelete ? (
        confirmDelete ? (
          <Button variant="destructive" disabled={pending} onClick={() => run(() => deleteFund(id), () => router.push(listHref))}>
            <Trash2 aria-hidden /> Confirmar exclusão
          </Button>
        ) : (
          <Button variant="ghost" className="text-destructive" onClick={() => setConfirmDelete(true)}>
            <Trash2 aria-hidden /> Excluir
          </Button>
        )
      ) : null}
    </div>
  );
}

/** Botões de cada linha da lista (só para a representação). */
export function ParticipantActions({
  fundId,
  studentId,
  name,
  status,
  needsAmount,
}: {
  fundId: string;
  studentId: string;
  name: string;
  status: "joined" | "reported" | "confirmed";
  /** Valor livre e a pessoa não informou: pede o valor antes de confirmar. */
  needsAmount: boolean;
}) {
  const [pending, run] = useRun();
  const [asking, setAsking] = useState(false);
  const [value, setValue] = useState("");

  if (asking) {
    const amount = parseMoney(value);
    return (
      <form
        className="flex items-center gap-1.5"
        onSubmit={(e) => {
          e.preventDefault();
          if (amount && amount > 0) run(() => confirmPayment(fundId, studentId, amount), () => setAsking(false));
        }}
      >
        <Input aria-label={`Valor pago por ${name}`} inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} className="h-9 w-24" autoFocus placeholder="Valor" />
        <Button type="submit" size="icon" variant="default" disabled={pending || !amount} aria-label="Confirmar">
          {pending ? spin : <Check aria-hidden />}
        </Button>
        <Button type="button" size="icon" variant="ghost" onClick={() => setAsking(false)} aria-label="Cancelar">
          <X aria-hidden />
        </Button>
      </form>
    );
  }

  if (status === "confirmed") {
    return (
      <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => unconfirmPayment(fundId, studentId))} aria-label={`Desfazer confirmação de ${name}`}>
        {pending ? spin : <Undo2 aria-hidden />} Desfazer
      </Button>
    );
  }
  return (
    <span className="flex items-center gap-1">
      <Button
        size="sm"
        variant={status === "reported" ? "default" : "outline"}
        disabled={pending}
        onClick={() => (needsAmount ? setAsking(true) : run(() => confirmPayment(fundId, studentId)))}
        aria-label={`Confirmar pagamento de ${name}`}
      >
        {pending ? spin : <Check aria-hidden />} Confirmar
      </Button>
      <Button size="icon" variant="ghost" disabled={pending} onClick={() => run(() => removeParticipant(fundId, studentId))} aria-label={`Tirar ${name} da lista`}>
        <X aria-hidden />
      </Button>
    </span>
  );
}

/** Registrar quem pagou em mãos e não entrou pelo portal. */
export function AddPayer({
  fundId,
  people,
  freeAmount,
}: {
  fundId: string;
  people: { id: string; name: string }[];
  freeAmount: boolean;
}) {
  const [pending, run] = useRun();
  const [open, setOpen] = useState(false);
  const [studentId, setStudentId] = useState("");
  const [value, setValue] = useState("");
  if (!people.length) return null;
  if (!open) {
    return (
      <Button variant="outline" size="sm" className="self-start" onClick={() => setOpen(true)}>
        <UserPlus aria-hidden /> Registrar pagamento de alguém
      </Button>
    );
  }
  const amount = freeAmount ? parseMoney(value) : null;
  return (
    <form
      className="surface squircle flex flex-col gap-3 rounded-2xl p-4"
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        if (!studentId || (freeAmount && !amount)) return;
        run(
          () => confirmPayment(fundId, studentId, amount),
          () => {
            setStudentId("");
            setValue("");
            setOpen(false);
          },
        );
      }}
    >
      <p className="text-muted-foreground text-xs">Para quem pagou em mãos e não entrou pelo portal. Já entra como pago.</p>
      <Field id="payer" label="Quem pagou">
        <NativeSelect id="payer" value={studentId} onChange={(e) => setStudentId(e.target.value)} required>
          <option value="" disabled>
            Escolha
          </option>
          {people.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </NativeSelect>
      </Field>
      {freeAmount ? (
        <Field id="payer_amount" label="Valor">
          <Input id="payer_amount" inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} required />
        </Field>
      ) : null}
      <div className="flex gap-2">
        <Button type="submit" disabled={pending || !studentId || (freeAmount && !amount)}>
          {pending ? spin : <Check aria-hidden />} Registrar como pago
        </Button>
        <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
          Voltar
        </Button>
      </div>
    </form>
  );
}

/** Lançar gasto com foto da nota. */
export function ExpenseForm({ fundId, userId }: { fundId: string; userId: string }) {
  const [state, action, pending] = useIdempotentAction(addExpense);
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState(state);
  const err = state.fieldErrors ?? {};

  // Ajusta o estado durante a renderização (sem efeito): gasto lançado fecha o formulário.
  if (seen !== state) {
    setSeen(state);
    if (state.ok) setOpen(false);
  }

  useEffect(() => {
    if (state.ok) toast.success(state.message ?? "Gasto lançado na prestação de contas.");
  }, [state]);

  if (!open) {
    return (
      <Button variant="outline" size="sm" className="self-start" onClick={() => setOpen(true)}>
        <Plus aria-hidden /> Lançar gasto
      </Button>
    );
  }

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(() => action(formData));
  }

  return (
    <form onSubmit={onSubmit} className="surface squircle flex flex-col gap-4 rounded-2xl p-4">
      <input type="hidden" name="fund_id" value={fundId} />
      <Field id="exp_description" label="O que foi comprado" error={err.description}>
        <Input id="exp_description" name="description" maxLength={200} required placeholder="Ex.: Cesta de café da manhã" />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field id="exp_amount" label="Valor" error={err.amount}>
          <Input id="exp_amount" name="amount" inputMode="decimal" required placeholder="0,00" />
        </Field>
        <Field id="exp_spent_on" label="Data" optional error={err.spent_on}>
          <Input id="exp_spent_on" name="spent_on" type="date" />
        </Field>
      </div>
      <PhotoPicker userId={userId} bucket="funds" folder={`${fundId}/expenses`} label="Foto da nota ou recibo" />
      <FormMessage state={state.ok ? {} : state} />
      <div className="flex gap-2">
        <SubmitButton pending={pending} pendingText="Lançando…">
          Lançar gasto
        </SubmitButton>
        <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
          Voltar
        </Button>
      </div>
    </form>
  );
}

export function DeleteExpenseButton({ id, label }: { id: string; label: string }) {
  const [pending, run] = useRun();
  const [confirm, setConfirm] = useState(false);
  return confirm ? (
    <Button size="sm" variant="destructive" disabled={pending} onClick={() => run(() => deleteExpense(id))}>
      {pending ? spin : <Trash2 aria-hidden />} Apagar
    </Button>
  ) : (
    <Button size="icon" variant="ghost" onClick={() => setConfirm(true)} aria-label={`Apagar gasto ${label}`}>
      <Trash2 aria-hidden />
    </Button>
  );
}
