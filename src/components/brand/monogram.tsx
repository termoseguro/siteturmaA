import { cn } from "@/lib/utils";

/** Letra do monograma: última palavra do nome do app ("Turma A" → "A"). */
function monogramLetter(name: string) {
  const words = name.trim().split(/\s+/);
  return (words.at(-1)?.[0] ?? "T").toUpperCase();
}

/**
 * Selo/monograma da turma: um brasão redondo com a letra em Fraunces itálico.
 * Use `name` (nome do app) ou `letter` direto. Decorativo por padrão (aria-hidden).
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
        "bg-primary text-primary-foreground relative inline-grid size-9 shrink-0 place-items-center rounded-full",
        "font-display text-[1.15em] leading-none font-semibold italic shadow-[inset_0_0_0_2px_var(--primary),inset_0_0_0_3.5px_color-mix(in_oklch,var(--primary-foreground)_55%,transparent)]",
        className,
      )}
      style={{ fontVariationSettings: '"SOFT" 100, "opsz" 48' }}
    >
      {letter ?? monogramLetter(name)}
    </span>
  );
}

/** Monograma + nome do app, para o cabeçalho e telas de entrada. */
export function Wordmark({ name, className }: { name: string; className?: string }) {
  return (
    <span className={cn("inline-flex min-w-0 items-center gap-2.5", className)}>
      <Monogram name={name} />
      <span
        className="font-display truncate text-lg leading-none font-semibold tracking-tight"
        style={{ fontVariationSettings: '"SOFT" 50, "opsz" 36' }}
      >
        {name}
      </span>
    </span>
  );
}
