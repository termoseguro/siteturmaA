import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * Caixa de seleção com área de toque grande: o cartão inteiro é o rótulo
 * (mínimo 44px de altura), e fica destacado quando marcado.
 */
export function CheckboxField({
  id,
  name,
  label,
  description,
  error,
  required,
  defaultChecked,
  emphasis,
  className,
}: {
  id: string;
  name: string;
  label: ReactNode;
  description?: ReactNode;
  error?: string;
  required?: boolean;
  defaultChecked?: boolean;
  /** Fundo levemente destacado (ex.: termo de consentimento). */
  emphasis?: boolean;
  className?: string;
}) {
  const descId = description ? `${id}-desc` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [descId, errorId].filter(Boolean).join(" ") || undefined;

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label
        htmlFor={id}
        className={cn(
          "flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border p-3.5 text-sm transition-colors duration-200 motion-reduce:transition-none",
          "has-[:checked]:border-primary/60 has-[:checked]:bg-primary/5",
          "has-[:focus-visible]:ring-ring/50 has-[:focus-visible]:ring-[3px]",
          emphasis ? "bg-muted/60" : "bg-background/60",
          error && "border-destructive",
        )}
      >
        <input
          id={id}
          type="checkbox"
          name={name}
          required={required}
          defaultChecked={defaultChecked}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className="accent-primary mt-px size-5 shrink-0 cursor-pointer"
        />
        <span className="flex flex-col gap-1">
          <span className="leading-snug font-medium text-pretty">{label}</span>
          {description ? (
            <span id={descId} className="text-muted-foreground text-xs leading-relaxed text-pretty">
              {description}
            </span>
          ) : null}
        </span>
      </label>
      {error ? (
        <p id={errorId} className="text-destructive text-xs font-medium">
          {error}
        </p>
      ) : null}
    </div>
  );
}
