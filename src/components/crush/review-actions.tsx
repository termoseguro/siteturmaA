"use client";

import { useTransition } from "react";
import { Check, Loader2, ShieldOff } from "lucide-react";

import { Button } from "@/components/ui/button";
import { toast } from "@/lib/toast";
import { reviewCrushReports } from "@/server/actions/crush";

export function CrushReviewActions({ reportedId, suspended }: { reportedId: string; suspended: boolean }) {
  const [pending, start] = useTransition();
  function run(reactivate: boolean) {
    start(async () => {
      const res = await reviewCrushReports(reportedId, reactivate);
      if (res.ok) toast.success(res.message ?? "Pronto, está salvo.");
      else toast.error(res.message ?? "Não foi possível concluir. Confira sua internet e tente de novo.");
    });
  }
  const spin = <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden />;
  return (
    <div className="flex flex-wrap gap-2">
      {suspended ? (
        <>
          <Button size="sm" variant="outline" disabled={pending} onClick={() => run(true)}>
            {pending ? spin : <Check aria-hidden />} Reativar
          </Button>
          <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(false)}>
            <ShieldOff aria-hidden /> Manter fora
          </Button>
        </>
      ) : (
        <Button size="sm" variant="outline" disabled={pending} onClick={() => run(false)}>
          {pending ? spin : <Check aria-hidden />} Marcar como revisado
        </Button>
      )}
    </div>
  );
}
