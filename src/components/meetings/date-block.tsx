import { dateBlock } from "@/lib/meetings";
import { cn } from "@/lib/utils";

/** Bloco de data (dia grande + mês) à esquerda dos cartões de reunião. */
export function DateBlock({ iso, muted, className }: { iso: string; muted?: boolean; className?: string }) {
  const { day, month } = dateBlock(iso);
  return (
    <span
      aria-hidden
      className={cn(
        "squircle grid size-14 shrink-0 place-content-center rounded-2xl text-center leading-none",
        muted ? "bg-muted text-muted-foreground" : "bg-brand-soft text-primary",
        className,
      )}
    >
      <span data-numeric className="text-xl font-extrabold tracking-[-0.03em]">
        {day}
      </span>
      <span className="mt-0.5 text-[0.7rem] font-bold uppercase">{month}</span>
    </span>
  );
}
