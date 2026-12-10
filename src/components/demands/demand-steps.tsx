import { Check, X } from "lucide-react";

import { DEMAND_STATUS_LABEL, DEMAND_STEPS, type DemandStatus } from "@/lib/demands";
import { cn } from "@/lib/utils";

/** Trilha Enviado → Em análise → Resolvido (ou Recusado no fim). */
export function DemandSteps({ status }: { status: DemandStatus }) {
  const refused = status === "recusado";
  const steps = refused ? (["enviado_coordenacao", "em_analise", "recusado"] as const) : DEMAND_STEPS;
  const current = refused ? 2 : DEMAND_STEPS.indexOf(status as (typeof DEMAND_STEPS)[number]);

  return (
    <ol className="relative grid grid-cols-3" aria-label={`Situação: ${DEMAND_STATUS_LABEL[status]}`}>
      {/* trilho entre os pontos (do centro da 1ª ao centro da 3ª coluna) */}
      <span aria-hidden className="bg-border absolute top-3 right-[16.66%] left-[16.66%] h-0.5 rounded-full" />
      <span
        aria-hidden
        className={cn("absolute top-3 left-[16.66%] h-0.5 rounded-full", refused ? "bg-destructive" : "bg-primary")}
        style={{ width: `${(Math.max(0, current) / 2) * 66.66}%` }}
      />
      {steps.map((s, i) => {
        const done = i <= current;
        const isRefused = s === "recusado";
        return (
          <li key={s} className="relative flex flex-col items-center gap-1.5 text-center">
            <span
              aria-hidden
              className={cn(
                "grid size-6 place-items-center rounded-full border-2",
                isRefused
                  ? "border-destructive bg-destructive text-white"
                  : done
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card",
              )}
            >
              {isRefused ? <X className="size-3.5" /> : done ? <Check className="size-3.5" /> : null}
            </span>
            <span
              className={cn(
                "text-[0.7rem] leading-tight font-semibold text-balance",
                i === current ? "text-foreground" : "text-muted-foreground",
              )}
              aria-current={i === current ? "step" : undefined}
            >
              {DEMAND_STATUS_LABEL[s]}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
