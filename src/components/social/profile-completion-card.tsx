import Link from "next/link";
import { ChevronRight } from "lucide-react";

import { cn } from "@/lib/utils";

/** "Seu perfil está 40% completo": anel de progresso + o que falta. Some quando chega a 100%. */
export function ProfileCompletionCard({
  percent,
  missing,
  href = "/perfil/editar",
  className,
}: {
  percent: number;
  missing: string[];
  href?: string;
  className?: string;
}) {
  if (percent >= 100) return null;
  const r = 20;
  const c = 2 * Math.PI * r;
  return (
    <Link
      href={href}
      className={cn(
        "surface squircle focus-visible:ring-ring/40 flex items-center gap-4 rounded-2xl p-4 outline-none transition-transform focus-visible:ring-[3px] active:scale-[0.99]",
        className,
      )}
    >
      <span className="relative grid size-14 shrink-0 place-items-center">
        <svg viewBox="0 0 48 48" className="absolute inset-0 -rotate-90" aria-hidden>
          <circle cx="24" cy="24" r={r} fill="none" strokeWidth="5" className="stroke-muted" />
          <circle
            cx="24"
            cy="24"
            r={r}
            fill="none"
            strokeWidth="5"
            strokeLinecap="round"
            className="stroke-primary"
            strokeDasharray={c}
            strokeDashoffset={c * (1 - percent / 100)}
          />
        </svg>
        <span data-numeric className="text-sm font-extrabold">
          {percent}%
        </span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-bold">Complete seu perfil</span>
        <span className="text-muted-foreground line-clamp-2 block text-sm">
          A turma te conhece melhor. Falta: {missing.slice(0, 3).join(", ").toLocaleLowerCase("pt-BR")}
          {missing.length > 3 ? "…" : "."}
        </span>
      </span>
      <ChevronRight className="text-muted-foreground/60 size-5 shrink-0" aria-hidden />
    </Link>
  );
}
