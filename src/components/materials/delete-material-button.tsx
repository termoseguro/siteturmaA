"use client";

import { useState, useTransition } from "react";
import { Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { toast } from "@/lib/toast";
import { deleteMaterial } from "@/server/actions/materials";

/** Excluir com confirmação em dois toques (sem modal). */
export function DeleteMaterialButton({ materialId, label = "Excluir" }: { materialId: string; label?: string }) {
  const [confirm, setConfirm] = useState(false);
  const [pending, start] = useTransition();
  if (!confirm) {
    return (
      <Button size="sm" variant="ghost" className="text-destructive" onClick={() => setConfirm(true)}>
        <Trash2 aria-hidden /> {label}
      </Button>
    );
  }
  return (
    <span className="inline-flex gap-1">
      <Button
        size="sm"
        variant="destructive"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const res = await deleteMaterial(materialId);
            if (res.ok) toast.success(res.message ?? "Excluído.");
            else toast.error(res.message ?? "Não foi possível concluir. Confira sua internet e tente de novo.");
            setConfirm(false);
          })
        }
      >
        <Trash2 aria-hidden /> Confirmar
      </Button>
      <Button size="sm" variant="ghost" onClick={() => setConfirm(false)}>
        Voltar
      </Button>
    </span>
  );
}
