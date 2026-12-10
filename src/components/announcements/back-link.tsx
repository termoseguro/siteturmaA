import Link from "next/link";
import { ChevronLeft } from "lucide-react";

/** "‹ Avisos": volta para a lista do painel. */
export function BackLink({ href = "/admin/avisos", label = "Avisos" }: { href?: string; label?: string }) {
  return (
    <Link
      href={href}
      className="text-primary hover:bg-primary/8 -ml-3 inline-flex min-h-11 w-fit items-center gap-0.5 rounded-full pr-3 pl-2 text-sm font-semibold transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40"
    >
      <ChevronLeft className="size-5" aria-hidden />
      {label}
    </Link>
  );
}
