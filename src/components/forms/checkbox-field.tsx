import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * Liga/desliga com área de toque grande: a linha inteira é o rótulo (mínimo 44px).
 * Padrão: interruptor estilo iOS à direita (preferências).
 * `emphasis`: caixa de seleção à esquerda sobre fundo tingido (aceites, ex.: consentimento).
 */
export function CheckboxField({
  id,
  name,
  label,
  description,
  error,
  required,
  defaultChecked,
  checked,
  onCheckedChange,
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
  /** Controlado (opcional). */
  checked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  /** Aceite em destaque: caixa de seleção sobre fundo tingido. */
  emphasis?: boolean;
  className?: string;
}) {
  const descId = description ? `${id}-desc` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [descId, errorId].filter(Boolean).join(" ") || undefined;

  const input = (
    <input
      id={id}
      type="checkbox"
      role={emphasis ? undefined : "switch"}
      name={name}
      required={required}
      defaultChecked={checked === undefined ? defaultChecked : undefined}
      checked={checked}
      onChange={onCheckedChange ? (e) => onCheckedChange(e.target.checked) : undefined}
      aria-invalid={error ? true : undefined}
      aria-describedby={describedBy}
      className={cn(
        "shrink-0 cursor-pointer outline-none",
        emphasis
          ? "accent-primary mt-0.5 size-5 focus-visible:ring-ring/40 rounded focus-visible:ring-[3px]"
          : [
              // Interruptor: trilho + bolinha (pseudo-elemento), só transform e cor.
              "bg-muted-foreground/25 checked:bg-primary relative h-7 w-12 appearance-none rounded-full",
              "transition-[background-color,box-shadow] duration-200 motion-reduce:transition-none",
              "before:absolute before:top-0.5 before:left-0.5 before:size-6 before:rounded-full before:bg-white",
              "before:shadow-[0_1px_3px_oklch(0_0_0/25%)] before:transition-transform before:duration-200 before:ease-(--ease-out-soft)",
              "checked:before:translate-x-5 motion-reduce:before:transition-none",
              "focus-visible:ring-ring/40 focus-visible:ring-[3px]",
              "aria-invalid:ring-destructive/40 aria-invalid:ring-2",
            ],
      )}
    />
  );

  const text = (
    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
      <span className="text-[0.95rem] leading-snug font-semibold text-pretty">{label}</span>
      {description ? (
        <span id={descId} className="text-muted-foreground text-[0.8rem] leading-relaxed text-pretty">
          {description}
        </span>
      ) : null}
    </span>
  );

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label
        htmlFor={id}
        className={cn(
          "flex min-h-11 cursor-pointer gap-3",
          emphasis
            ? cn(
                "squircle bg-secondary/70 items-start rounded-xl p-3.5 transition-[box-shadow] duration-200",
                error && "ring-destructive/50 ring-2",
              )
            : "items-center",
        )}
      >
        {emphasis ? (
          <>
            {input}
            {text}
          </>
        ) : (
          <>
            {text}
            {input}
          </>
        )}
      </label>
      {error ? (
        <p id={errorId} className="text-destructive text-xs font-medium">
          {error}
        </p>
      ) : null}
    </div>
  );
}
