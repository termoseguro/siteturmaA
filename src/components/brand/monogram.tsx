import { cn } from "@/lib/utils";

/** Letra do ícone: última palavra do nome do app ("Turma A" → "A"). */
function monogramLetter(name: string) {
  const words = name.trim().split(/\s+/);
  return (words.at(-1)?.[0] ?? "T").toUpperCase();
}

/**
 * Ícone do app: squircle com o gradiente da marca e a letra em branco.
 * Use `name` (nome do app) ou `letter` direto. Decorativo (aria-hidden).
 */
export function Monogram({
  name = "Turma A",
  letter,
  className,
}: {
  name?: string;
  letter?: string;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "bg-brand squircle relative inline-grid size-9 shrink-0 place-items-center rounded-[0.7rem] text-[1.05em] leading-none font-extrabold tracking-tight text-white",
        "shadow-[inset_0_1px_0_oklch(1_0_0/25%),0_4px_12px_-4px_oklch(0.53_0.23_300/55%)]",
        className,
      )}
    >
      {letter ?? monogramLetter(name)}
    </span>
  );
}

/** Ícone + nome do app, para o cabeçalho e telas de entrada. */
export function Wordmark({ name, className }: { name: string; className?: string }) {
  return (
    <span className={cn("inline-flex min-w-0 items-center gap-2.5", className)}>
      <Monogram name={name} />
      <span className="truncate text-[1.05rem] leading-none font-extrabold tracking-[-0.025em]">{name}</span>
    </span>
  );
}
