"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2, Pencil, RotateCcw, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { toast } from "@/lib/toast";
import { deleteClassified, setClassifiedOpen } from "@/server/actions/classifieds";

/** Ações do autor: editar, encerrar ("vendi/resolvi"), renovar e excluir. */
export function OwnerActions({
  id,
  editHref,
  listHref,
  canReopen,
  isOpen,
}: {
  id: string;
  editHref: string;
  listHref: string;
  canReopen: boolean;
  isOpen: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [confirmDelete, setConfirmDelete] = useState(false);

  function run(fn: () => Promise<{ ok?: boolean; message?: string }>, after?: () => void) {
    startTransition(async () => {
      const res = await fn();
      if (!res.ok) toast.error(res.message ?? "Não foi possível concluir. Confira sua internet e tente de novo.");
      else {
        if (res.message) toast.success(res.message);
        after?.();
      }
    });
  }

  const spinner = <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden />;

  if (confirmDelete) {
    return (
      <div className="flex flex-col gap-2 rounded-2xl border p-4">
        <p className="text-sm font-semibold">Excluir este anúncio de vez?</p>
        <div className="flex gap-2">
          <Button
            variant="destructive"
            disabled={pending}
            onClick={() => run(() => deleteClassified(id), () => router.push(listHref))}
          >
            {pending ? spinner : <Trash2 aria-hidden />}
            Excluir
          </Button>
          <Button variant="ghost" disabled={pending} onClick={() => setConfirmDelete(false)}>
            Voltar
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-2" aria-busy={pending || undefined}>
      {isOpen ? (
        <Button variant="outline" disabled={pending} onClick={() => run(() => setClassifiedOpen(id, false))}>
          {pending ? spinner : <CheckCircle2 aria-hidden />}
          Encerrar
        </Button>
      ) : canReopen ? (
        <Button variant="outline" disabled={pending} onClick={() => run(() => setClassifiedOpen(id, true))}>
          {pending ? spinner : <RotateCcw aria-hidden />}
          Reabrir por 30 dias
        </Button>
      ) : null}
      <Button asChild variant="outline">
        <Link href={editHref}>
          <Pencil aria-hidden /> Editar
        </Link>
      </Button>
      <Button variant="ghost" className="text-destructive col-span-2" disabled={pending} onClick={() => setConfirmDelete(true)}>
        <Trash2 aria-hidden /> Excluir anúncio
      </Button>
    </div>
  );
}
