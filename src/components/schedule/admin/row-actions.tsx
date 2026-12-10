"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Loader2, Pencil, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { toast } from "@/lib/toast";
import { deleteSlot, deleteSubject, restoreSlot } from "@/server/actions/subjects";

/** Editar e excluir matéria. Excluir pede confirmação: leva junto horários e faltas lançadas. */
export function SubjectActions({ id, name, editHref }: { id: string; name: string; editHref: string }) {
  const [pending, startTransition] = useTransition();
  const [confirm, setConfirm] = useState(false);

  function remove() {
    startTransition(async () => {
      const res = await deleteSubject(id);
      if (res.ok) toast.success(res.message ?? "Matéria excluída.");
      else {
        toast.error(res.message ?? "Não deu certo. Tente de novo.");
        setConfirm(false);
      }
    });
  }

  if (confirm) {
    return (
      <div className="flex flex-col items-end gap-1 sm:flex-row sm:items-center sm:gap-1.5">
        <span className="text-muted-foreground hidden max-w-52 text-right text-xs sm:block">
          Apaga também os horários e as faltas lançadas nela.
        </span>
        <div className="flex gap-1.5">
          <Button size="sm" variant="destructive" disabled={pending} onClick={remove} aria-label={`Confirmar exclusão de ${name}`}>
            {pending ? <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden /> : <Trash2 aria-hidden />}
            Excluir
          </Button>
          <Button size="sm" variant="ghost" disabled={pending} onClick={() => setConfirm(false)}>
            Voltar
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-0.5">
      <Button asChild size="icon" variant="ghost" aria-label={`Editar ${name}`}>
        <Link href={editHref}>
          <Pencil aria-hidden />
        </Link>
      </Button>
      <Button
        size="icon"
        variant="ghost"
        className="text-destructive hover:text-destructive"
        onClick={() => setConfirm(true)}
        aria-label={`Excluir ${name}`}
      >
        <Trash2 aria-hidden />
      </Button>
    </div>
  );
}

/** Editar e excluir horário (com Desfazer no toast). */
export function SlotActions({ id, label, editHref }: { id: string; label: string; editHref: string }) {
  const [pending, startTransition] = useTransition();

  function remove() {
    startTransition(async () => {
      const res = await deleteSlot(id);
      if (!res.ok || !res.snapshot) {
        toast.error(res.message ?? "Não deu certo. Tente de novo.");
        return;
      }
      const snapshot = res.snapshot;
      toast.success(res.message ?? "Horário excluído.", {
        action: {
          label: "Desfazer",
          onClick: () =>
            startTransition(async () => {
              const back = await restoreSlot(snapshot);
              if (back.ok) toast.success(back.message ?? "Horário de volta.");
              else toast.error(back.message ?? "Não foi possível desfazer.");
            }),
        },
      });
    });
  }

  return (
    <div className="flex items-center gap-0.5">
      <Button asChild size="icon" variant="ghost" aria-label={`Editar ${label}`}>
        <Link href={editHref}>
          <Pencil aria-hidden />
        </Link>
      </Button>
      <Button
        size="icon"
        variant="ghost"
        className="text-destructive hover:text-destructive"
        disabled={pending}
        onClick={remove}
        aria-label={`Excluir ${label}`}
      >
        {pending ? <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden /> : <Trash2 aria-hidden />}
      </Button>
    </div>
  );
}
