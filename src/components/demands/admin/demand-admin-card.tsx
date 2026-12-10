"use client";

import { startTransition, useEffect, useState, useTransition, type FormEvent } from "react";
import { Eye, EyeOff, Loader2, Pencil, Trash2 } from "lucide-react";

import { useIdempotentAction } from "@/components/admin/use-idempotent-action";
import { CheckboxField } from "@/components/forms/checkbox-field";
import { Field } from "@/components/forms/field";
import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import {
  DEMAND_CATEGORIES,
  DEMAND_CATEGORY_LABEL,
  DEMAND_ORIGIN_LABEL,
  DEMAND_STATUSES,
  DEMAND_STATUS_BADGE,
  DEMAND_STATUS_LABEL,
  type DemandStatus,
} from "@/lib/demands";
import { toast } from "@/lib/toast";
import { changeDemandStatus, deleteDemand, saveDemand, setDemandPublic } from "@/server/actions/demands";

export type AdminDemand = {
  id: string;
  title: string;
  description: string | null;
  category: string;
  origin: string;
  status: DemandStatus;
  is_public: boolean;
  support_count: number;
  response: string | null;
  authorName: string | null;
};

/** Formulário de criar/editar (sem `demand` = nova). */
export function DemandForm({ demand, onDone }: { demand?: AdminDemand; onDone?: () => void }) {
  const [state, action, pending] = useIdempotentAction(saveDemand);
  const err = state.fieldErrors ?? {};
  const prefix = demand?.id ?? "nova";

  useEffect(() => {
    if (state.ok) {
      toast.success(state.message ?? "Salvo.");
      onDone?.();
    }
  }, [state, onDone]);

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(() => action(formData));
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      {demand ? <input type="hidden" name="id" value={demand.id} /> : null}
      <Field id={`${prefix}-title`} label="Título" error={err.title}>
        <Input id={`${prefix}-title`} name="title" defaultValue={demand?.title} maxLength={120} required />
      </Field>
      <Field id={`${prefix}-category`} label="Categoria">
        <NativeSelect id={`${prefix}-category`} name="category" defaultValue={demand?.category ?? "geral"}>
          {DEMAND_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {DEMAND_CATEGORY_LABEL[c]}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <Field id={`${prefix}-description`} label="Descrição" optional error={err.description}>
        <Textarea id={`${prefix}-description`} name="description" defaultValue={demand?.description ?? ""} rows={3} maxLength={2000} />
      </Field>
      <Field id={`${prefix}-response`} label="Resposta da coordenação" optional error={err.response} hint="Aparece para a turma no cartão da demanda.">
        <Textarea id={`${prefix}-response`} name="response" defaultValue={demand?.response ?? ""} rows={2} maxLength={2000} />
      </Field>
      <CheckboxField
        id={`${prefix}-public`}
        name="is_public"
        defaultChecked={demand ? demand.is_public : true}
        label="Visível para a turma"
        description="Desmarcado, fica na triagem (só a representação vê)."
      />
      <FormMessage state={state.ok ? {} : state} />
      <SubmitButton pending={pending} pendingText="Salvando…" className="self-start">
        {demand ? "Salvar" : "Criar demanda"}
      </SubmitButton>
    </form>
  );
}

function StatusForm({ demand }: { demand: AdminDemand }) {
  const [state, action, pending] = useIdempotentAction(changeDemandStatus);
  useEffect(() => {
    if (state.ok) toast.success(state.message ?? "Atualizado.");
  }, [state]);
  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(() => action(formData));
  }
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-2">
      <input type="hidden" name="id" value={demand.id} />
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor={`st-${demand.id}`} className="text-sm font-semibold">
          Mudar para
        </label>
        <NativeSelect id={`st-${demand.id}`} name="status" defaultValue={demand.status} className="h-10 w-auto flex-1">
          {DEMAND_STATUSES.map((s) => (
            <option key={s} value={s}>
              {DEMAND_STATUS_LABEL[s]}
            </option>
          ))}
        </NativeSelect>
      </div>
      <label htmlFor={`note-${demand.id}`} className="sr-only">
        Nota para o histórico
      </label>
      <Input id={`note-${demand.id}`} name="note" maxLength={500} placeholder="Nota para o histórico (opcional)" />
      {state.ok ? null : <FormMessage state={state} />}
      <SubmitButton size="sm" variant="outline" pending={pending} pendingText="Salvando…" className="self-start">
        Atualizar status
      </SubmitButton>
    </form>
  );
}

export function DemandAdminCard({ demand }: { demand: AdminDemand }) {
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [pending, startAction] = useTransition();

  function run(fn: () => Promise<{ ok?: boolean; message?: string }>) {
    startAction(async () => {
      const res = await fn();
      if (res.ok) toast.success(res.message ?? "Feito.");
      else toast.error(res.message ?? "Não deu certo.");
    });
  }

  return (
    <li className="squircle bg-card flex flex-col gap-3 rounded-2xl border p-4">
      <div className="flex flex-wrap items-center gap-1.5 text-xs">
        <Badge variant={DEMAND_STATUS_BADGE[demand.status]}>{DEMAND_STATUS_LABEL[demand.status]}</Badge>
        {!demand.is_public ? <Badge variant="muted">Triagem</Badge> : null}
        <span className="text-muted-foreground">
          {DEMAND_ORIGIN_LABEL[demand.origin]}
          {demand.authorName ? `: ${demand.authorName}` : ""} · {demand.support_count} apoio{demand.support_count === 1 ? "" : "s"}
        </span>
      </div>
      {editing ? (
        <DemandForm demand={demand} onDone={() => setEditing(false)} />
      ) : (
        <>
          <p className="font-bold">{demand.title}</p>
          {demand.description ? <p className="text-muted-foreground line-clamp-3 text-sm whitespace-pre-line">{demand.description}</p> : null}
          {demand.is_public ? <StatusForm demand={demand} /> : null}
        </>
      )}
      <div className="flex flex-wrap gap-1.5" aria-busy={pending || undefined}>
        <Button size="sm" variant={demand.is_public ? "ghost" : "default"} disabled={pending} onClick={() => run(() => setDemandPublic(demand.id, !demand.is_public))}>
          {pending ? <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden /> : demand.is_public ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
          {demand.is_public ? "Voltar à triagem" : "Publicar para a turma"}
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setEditing((v) => !v)}>
          <Pencil aria-hidden /> {editing ? "Cancelar edição" : "Editar"}
        </Button>
        {confirm ? (
          <>
            <Button size="sm" variant="destructive" disabled={pending} onClick={() => run(() => deleteDemand(demand.id))}>
              <Trash2 aria-hidden /> Confirmar exclusão
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setConfirm(false)}>
              Voltar
            </Button>
          </>
        ) : (
          <Button size="sm" variant="ghost" className="text-destructive" onClick={() => setConfirm(true)}>
            <Trash2 aria-hidden /> Excluir
          </Button>
        )}
      </div>
    </li>
  );
}

export function NewDemand() {
  const [open, setOpen] = useState(false);
  if (!open) return <Button onClick={() => setOpen(true)}>Nova demanda</Button>;
  return (
    <div className="surface squircle flex flex-col gap-3 rounded-2xl p-5">
      <p className="font-bold">Nova demanda</p>
      <DemandForm onDone={() => setOpen(false)} />
      <Button variant="ghost" className="self-start" onClick={() => setOpen(false)}>
        Fechar
      </Button>
    </div>
  );
}
