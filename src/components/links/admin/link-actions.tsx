"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, Eye, EyeOff, Loader2, Pencil, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { toast } from "@/lib/toast";
import { deleteLink, moveLink, setLinkPublished } from "@/server/actions/links";

/** Ações de um link no painel: subir/descer, mostrar/ocultar, editar e excluir. */
export function LinkActions({
  id,
  title,
  published,
  isFirst,
  isLast,
  editHref,
}: {
  id: string;
  title: string;
  published: boolean;
  isFirst: boolean;
  isLast: boolean;
  editHref: string;
}) {
  const [pending, startTransition] = useTransition();
  const [confirmDelete, setConfirmDelete] = useState(false);

  function run(fn: () => Promise<{ ok?: boolean; message?: string }>, quiet = false) {
    startTransition(async () => {
      const res = await fn();
      if (!res.ok) toast.error(res.message ?? "Não deu certo. Tente de novo.");
      else if (!quiet && res.message) toast.success(res.message);
    });
  }

  if (confirmDelete) {
    return (
      <div className="flex items-center gap-1.5">
        <Button size="sm" variant="destructive" disabled={pending} onClick={() => run(() => deleteLink(id))}>
          {pending ? <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden /> : <Trash2 aria-hidden />}
          Excluir
        </Button>
        <Button size="sm" variant="ghost" disabled={pending} onClick={() => setConfirmDelete(false)}>
          Voltar
        </Button>
      </div>
    );
  }

  return (
    <div className="flex items-center" aria-busy={pending || undefined}>
      <Button
        size="icon"
        variant="ghost"
        disabled={pending || isFirst}
        onClick={() => run(() => moveLink(id, "up"), true)}
        aria-label={`Subir ${title}`}
      >
        <ArrowUp aria-hidden />
      </Button>
      <Button
        size="icon"
        variant="ghost"
        disabled={pending || isLast}
        onClick={() => run(() => moveLink(id, "down"), true)}
        aria-label={`Descer ${title}`}
      >
        <ArrowDown aria-hidden />
      </Button>
      <Button
        size="icon"
        variant="ghost"
        disabled={pending}
        onClick={() => run(() => setLinkPublished(id, !published))}
        aria-label={published ? `Ocultar ${title} da turma` : `Mostrar ${title} para a turma`}
      >
        {published ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
      </Button>
      <Button asChild size="icon" variant="ghost" aria-label={`Editar ${title}`}>
        <Link href={editHref}>
          <Pencil aria-hidden />
        </Link>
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
    </div>
  );
}
