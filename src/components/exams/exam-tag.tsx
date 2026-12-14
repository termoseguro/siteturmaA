import { examTag } from "@/lib/exams";
import { cn } from "@/lib/utils";

/** Quadradinho com a sigla da prova (P1, P2, PF, REC...), no tom de "prova" da Agenda. */
export function ExamTag({ kind, label, muted, className }: { kind: string; label?: string | null; muted?: boolean; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid size-11 shrink-0 place-items-center rounded-xl text-[0.8rem] font-extrabold tracking-[-0.01em] tabular-nums",
        muted ? "bg-muted text-muted-foreground" : "bg-destructive/10 text-destructive",
        className,
      )}
    >
      {examTag(kind, label)}
    </span>
  );
}
