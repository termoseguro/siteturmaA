import { SUBJECT_TONE, subjectInitials, type SubjectColor } from "@/lib/schedule/colors";
import { cn } from "@/lib/utils";

/** Bloquinho da matéria: iniciais no tom da matéria (identidade, não estado). */
export function SubjectTile({ name, color, className }: { name: string; color: SubjectColor; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "squircle grid size-10 shrink-0 place-items-center rounded-xl text-[0.8rem] font-extrabold tracking-[-0.01em]",
        SUBJECT_TONE[color].tile,
        className,
      )}
    >
      {subjectInitials(name)}
    </span>
  );
}
