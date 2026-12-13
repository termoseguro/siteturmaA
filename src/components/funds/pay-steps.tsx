import { Check } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * "Como participar": três passos numerados, com o passo atual marcado.
 * current = índice do passo em andamento (0, 1 ou 2); os anteriores aparecem como feitos.
 */
export function PaySteps({ current, hasPix }: { current: 0 | 1 | 2; hasPix: boolean }) {
  const steps = [
    <>
      Toque em <strong className="font-semibold">Quero participar</strong>
    </>,
    hasPix ? <>Pague pelo Pix</> : <>Pague do jeito que quem organiza combinou</>,
    <>
      Volte aqui e toque em <strong className="font-semibold">Já paguei</strong>{" "}
      <span className="text-muted-foreground">(pode anexar o comprovante)</span>
    </>,
  ];
  return (
    <ol className="flex flex-col gap-2.5">
      {steps.map((label, i) => {
        const done = i < current;
        const now = i === current;
        return (
          <li key={i} aria-current={now ? "step" : undefined} className="flex items-start gap-3 text-sm">
            <span
              aria-hidden
              className={cn(
                "grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold tabular-nums",
                done
                  ? "bg-success/14 text-success"
                  : now
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-muted-foreground",
              )}
            >
              {done ? <Check className="size-3.5" strokeWidth={2.6} /> : i + 1}
            </span>
            <span className={cn("pt-1 text-pretty", now ? "text-foreground font-medium" : "text-muted-foreground")}>
              <span className="sr-only">{done ? "Feito: " : now ? "Agora: " : ""}</span>
              {label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
