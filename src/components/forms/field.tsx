import { cloneElement, isValidElement, type ReactNode } from "react";

import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

type A11yProps = { "aria-describedby"?: string; "aria-invalid"?: boolean | "true" | "false" };

/**
 * Rótulo + campo + dica + erro, com ids ligados para leitores de tela.
 * Se o filho for um único elemento, recebe `aria-describedby` (erro ou dica) e
 * `aria-invalid` automaticamente, a menos que já venham definidos.
 */
export function Field({
  id,
  label,
  hint,
  error,
  optional,
  className,
  children,
}: {
  id: string;
  label: string;
  hint?: ReactNode;
  error?: string;
  /** Mostra "opcional" ao lado do rótulo. */
  optional?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = error ? errorId : hint ? hintId : undefined;

  const control = isValidElement<A11yProps>(children)
    ? cloneElement(children, {
        "aria-describedby": children.props["aria-describedby"] ?? describedBy,
        "aria-invalid": children.props["aria-invalid"] ?? (error ? true : undefined),
      })
    : children;

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <Label htmlFor={id}>
        {label}
        {optional ? <span className="text-muted-foreground text-xs font-normal">(opcional)</span> : null}
      </Label>
      {control}
      {hint && !error ? (
        <p id={hintId} className="text-muted-foreground text-xs text-pretty">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} className="text-destructive text-xs font-medium">
          {error}
        </p>
      ) : null}
    </div>
  );
}
