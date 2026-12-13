"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Ban, CheckCircle2, Loader2, Pencil, RotateCcw, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { toast } from "@/lib/toast";
import { deleteLot, setLotStatus } from "@/server/actions/group-buys";

export function OrganizerActions({
  id,
  status,
  editHref,
  listHref,
  canEdit,
}: {
  id: string;
  status: "open" | "closed" | "canceled";
  editHref: string;
  listHref: string;
  canEdit: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [confirm, setConfirm] = useState(false);

  function run(fn: () => Promise<{ ok?: boolean; message?: string }>, after?: () => void) {
    startTransition(async () => {
      const res = await fn();
      if (res.ok) {
        toast.success(res.message ?? "Pronto, está salvo.");
        after?.();
      } else toast.error(res.message ?? "Não foi possível concluir. Confira sua internet e tente de novo.");
    });
  }

  const spin = <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden />;

  return (
    <div className="flex flex-wrap gap-2" aria-busy={pending || undefined}>
      {status === "open" ? (
        <Button variant="outline" disabled={pending} onClick={() => run(() => setLotStatus(id, "closed"))}>
          {pending ? spin : <CheckCircle2 aria-hidden />} Fechar pedidos
        </Button>
      ) : (
        <Button variant="outline" disabled={pending} onClick={() => run(() => setLotStatus(id, "open"))}>
          {pending ? spin : <RotateCcw aria-hidden />} Reabrir
        </Button>
      )}
      {canEdit ? (
        <Button asChild variant="ghost">
          <Link href={editHref}>
            <Pencil aria-hidden /> Editar
          </Link>
        </Button>
      ) : null}
      {status !== "canceled" ? (
        <Button variant="ghost" disabled={pending} onClick={() => run(() => setLotStatus(id, "canceled"))}>
          <Ban aria-hidden /> Cancelar compra
        </Button>
      ) : null}
      {confirm ? (
        <Button variant="destructive" disabled={pending} onClick={() => run(() => deleteLot(id), () => router.push(listHref))}>
          <Trash2 aria-hidden /> Confirmar exclusão
        </Button>
      ) : (
        <Button variant="ghost" className="text-destructive" onClick={() => setConfirm(true)}>
          <Trash2 aria-hidden /> Excluir
        </Button>
      )}
    </div>
  );
}
