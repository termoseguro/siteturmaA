"use client";

import { startTransition, useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import { ArrowDown, ArrowUp, Ban, Check, Plus, RotateCcw, ThumbsUp, Trash2 } from "lucide-react";

import { useIdempotentAction } from "@/components/admin/use-idempotent-action";
import { Field } from "@/components/forms/field";
import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/lib/toast";
import { addAgendaItem, deleteAgendaItem, moveAgendaItem, reviewAgendaItem } from "@/server/actions/meetings";

export type AdminItem = {
  id: string;
  title: string;
  description: string | null;
  status: string;
  origin: string;
  author: string | null;
  support_count: number;
  staff_note: string | null;
};

type Result = { ok?: boolean; message?: string };

function useRun() {
  const [pending, start] = useTransition();
  function run(fn: () => Promise<Result>, quiet = false) {
    start(async () => {
      const res = await fn();
      if (!res.ok) toast.error(res.message ?? "Não deu certo.");
      else if (!quiet && res.message) toast.success(res.message);
    });
  }
  return [pending, run] as const;
}

function Support({ n }: { n: number }) {
  return (
    <span className="text-muted-foreground inline-flex items-center gap-1 text-xs font-semibold tabular-nums">
      <ThumbsUp className="size-3.5" aria-hidden /> {n}
    </span>
  );
}

function DeclineForm({ itemId, onClose }: { itemId: string; onClose: () => void }) {
  const [note, setNote] = useState("");
  const [pending, run] = useRun();
  return (
    <div className="flex flex-col gap-2 pt-1">
      <label htmlFor={`note-${itemId}`} className="text-sm font-semibold">
        Motivo (a turma vê)
      </label>
      <Input
        id={`note-${itemId}`}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        maxLength={500}
        placeholder="Ex.: já resolvido com a coordenação"
      />
      <div className="flex gap-1.5">
        <Button size="sm" variant="destructive" disabled={pending} onClick={() => run(() => reviewAgendaItem(itemId, "recusado", note))}>
          <Ban aria-hidden /> Deixar de fora
        </Button>
        <Button size="sm" variant="ghost" onClick={onClose}>
          Voltar
        </Button>
      </div>
    </div>
  );
}

function ItemRow({ item, index, total }: { item: AdminItem; index?: number; total?: number }) {
  const [pending, run] = useRun();
  const [declining, setDeclining] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  return (
    <li className="flex flex-col gap-2 px-4 py-3.5 not-first:border-t" aria-busy={pending || undefined}>
      <div className="flex items-start gap-3">
        {index != null ? (
          <span data-numeric className="bg-secondary text-secondary-foreground mt-0.5 grid size-7 shrink-0 place-items-center rounded-full text-sm font-bold">
            {index + 1}
          </span>
        ) : null}
        <div className="min-w-0 flex-1">
          <p className="leading-snug font-semibold">{item.title}</p>
          {item.description ? <p className="text-muted-foreground mt-0.5 text-sm whitespace-pre-line">{item.description}</p> : null}
          <p className="text-muted-foreground mt-1 flex flex-wrap items-center gap-2 text-xs">
            {item.origin === "aluno" ? <span>Sugerido por {item.author ?? "aluno"}</span> : <span>Representação</span>}
            <Support n={item.support_count} />
          </p>
          {item.status === "recusado" && item.staff_note ? <p className="text-muted-foreground mt-1 text-sm">Motivo: {item.staff_note}</p> : null}
        </div>
        {index != null && total != null ? (
          <div className="flex shrink-0 flex-col">
            <Button size="icon" variant="ghost" className="size-9" disabled={pending || index === 0} onClick={() => run(() => moveAgendaItem(item.id, "up"), true)} aria-label="Subir na pauta">
              <ArrowUp aria-hidden />
            </Button>
            <Button size="icon" variant="ghost" className="size-9" disabled={pending || index === total - 1} onClick={() => run(() => moveAgendaItem(item.id, "down"), true)} aria-label="Descer na pauta">
              <ArrowDown aria-hidden />
            </Button>
          </div>
        ) : null}
      </div>

      {declining ? (
        <DeclineForm itemId={item.id} onClose={() => setDeclining(false)} />
      ) : (
        <div className="-ml-2 flex flex-wrap gap-1">
          {item.status === "sugerido" ? (
            <Button size="sm" disabled={pending} onClick={() => run(() => reviewAgendaItem(item.id, "pauta"))}>
              <Check aria-hidden /> Pôr na pauta
            </Button>
          ) : null}
          {item.status !== "recusado" ? (
            <Button size="sm" variant="ghost" disabled={pending} onClick={() => setDeclining(true)}>
              <Ban aria-hidden /> {item.status === "pauta" ? "Tirar da pauta" : "Deixar de fora"}
            </Button>
          ) : (
            <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => reviewAgendaItem(item.id, item.origin === "aluno" ? "sugerido" : "pauta"))}>
              <RotateCcw aria-hidden /> Reconsiderar
            </Button>
          )}
          {confirmDelete ? (
            <>
              <Button size="sm" variant="destructive" disabled={pending} onClick={() => run(() => deleteAgendaItem(item.id))}>
                <Trash2 aria-hidden /> Confirmar
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setConfirmDelete(false)}>
                Voltar
              </Button>
            </>
          ) : (
            <Button size="sm" variant="ghost" className="text-destructive" onClick={() => setConfirmDelete(true)} aria-label={`Excluir "${item.title}"`}>
              <Trash2 aria-hidden /> Excluir
            </Button>
          )}
        </div>
      )}
    </li>
  );
}

function AddItemForm({ meetingId }: { meetingId: string }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useIdempotentAction(addAgendaItem);
  const ref = useRef<HTMLFormElement>(null);
  const err = state.fieldErrors ?? {};
  useEffect(() => {
    if (state.ok) ref.current?.reset();
  }, [state]);
  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(() => action(formData));
  }
  if (!open)
    return (
      <Button variant="outline" size="sm" className="self-start" onClick={() => setOpen(true)}>
        <Plus aria-hidden /> Adicionar item
      </Button>
    );
  return (
    <form ref={ref} onSubmit={onSubmit} className="surface squircle flex flex-col gap-3 rounded-2xl p-4">
      <input type="hidden" name="meeting_id" value={meetingId} />
      <Field id="item-title" label="Assunto" error={err.title}>
        <Input id="item-title" name="title" maxLength={160} required />
      </Field>
      <Field id="item-description" label="Detalhes" optional error={err.description}>
        <Textarea id="item-description" name="description" rows={2} maxLength={1000} />
      </Field>
      <FormMessage state={state} />
      <div className="flex gap-2">
        <SubmitButton size="sm" pending={pending} pendingText="Adicionando…">
          Adicionar à pauta
        </SubmitButton>
        <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(false)}>
          Fechar
        </Button>
      </div>
    </form>
  );
}

export function AgendaManager({ meetingId, items }: { meetingId: string; items: AdminItem[] }) {
  const agenda = items.filter((i) => i.status === "pauta");
  const suggestions = items.filter((i) => i.status === "sugerido").sort((a, b) => b.support_count - a.support_count);
  const declined = items.filter((i) => i.status === "recusado");

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-bold tracking-[-0.02em]">Pauta ({agenda.length})</h2>
        {agenda.length > 0 ? (
          <ol className="surface squircle flex flex-col overflow-hidden rounded-2xl">
            {agenda.map((i, n) => (
              <ItemRow key={i.id} item={i} index={n} total={agenda.length} />
            ))}
          </ol>
        ) : (
          <p className="text-muted-foreground text-sm">Nenhum item ainda. Adicione os assuntos ou aceite sugestões da turma.</p>
        )}
        <AddItemForm meetingId={meetingId} />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="flex items-center gap-2 text-lg font-bold tracking-[-0.02em]">
          Sugestões da turma {suggestions.length > 0 ? <Badge variant="highlight">{suggestions.length}</Badge> : null}
        </h2>
        {suggestions.length > 0 ? (
          <ul className="surface squircle flex flex-col overflow-hidden rounded-2xl">
            {suggestions.map((i) => (
              <ItemRow key={i.id} item={i} />
            ))}
          </ul>
        ) : (
          <p className="text-muted-foreground text-sm">Nenhuma sugestão esperando decisão.</p>
        )}
      </section>

      {declined.length > 0 ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-bold tracking-[-0.02em]">Fora da pauta ({declined.length})</h2>
          <ul className="surface squircle flex flex-col overflow-hidden rounded-2xl">
            {declined.map((i) => (
              <ItemRow key={i.id} item={i} />
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
