"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Ban, Loader2, Pencil, RotateCcw, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { toast } from "@/lib/toast";
import { deleteEvent, setEventCanceled } from "@/server/actions/calendar";

/** Ações de uma linha do calendário no painel: editar, cancelar/reativar e excluir (só cancelado). */
export function EventActions({ id, title, canceled, editHref }: { id: string; title: string; canceled: boolean; editHref: string }) {
  const [pending, startTransition] = useTransition();
  const [confirmDelete, setConfirmDelete] = useState(false);

  function run(fn: () => Promise<{ ok?: boolean; message?: string }>, undo?: () => void) {
    startTransition(async () => {
      const res = await fn();
      if (res.ok) {
        toast.success(res.message ?? "Feito.", undo ? { action: { label: "Desfazer", onClick: undo } } : {});
      } else {
        toast.error(res.message ?? "Não deu certo. Tente de novo.");
      }
    });
  }

  const cancel = () => run(() => setEventCanceled(id, true), () => run(() => setEventCanceled(id, false)));
  const restore = () => run(() => setEventCanceled(id, false));

  if (confirmDelete) {
    return (
      <div className="flex items-center gap-1.5">
        <Button
          size="sm"
          variant="destructive"
          disabled={pending}
          onClick={() => run(() => deleteEvent(id))}
          aria-label={`Confirmar exclusão de ${title}`}
        >
          {pending ? <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden /> : <Trash2 aria-hidden />}
          Excluir
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setConfirmDelete(false)} disabled={pending}>
          Voltar
        </Button>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-0.5">
      <Button asChild size="icon" variant="ghost" aria-label={`Editar ${title}`}>
        <Link href={editHref}>
          <Pencil aria-hidden />
        </Link>
      </Button>
      {canceled ? (
        <>
          <Button size="icon" variant="ghost" disabled={pending} onClick={restore} aria-label={`Reativar ${title}`}>
            {pending ? <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden /> : <RotateCcw aria-hidden />}
          </Button>
          <Button
            size="icon"
            variant="ghost"
            className="text-destructive hover:text-destructive"
            disabled={pending}
            onClick={() => setConfirmDelete(true)}
            aria-label={`Excluir ${title}`}
          >
            <Trash2 aria-hidden />
          </Button>
        </>
      ) : (
        <Button size="icon" variant="ghost" disabled={pending} onClick={cancel} aria-label={`Cancelar ${title}`}>
          {pending ? <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden /> : <Ban aria-hidden />}
        </Button>
      )}
    </div>
  );
}
