import Link from "next/link";
import { ChevronLeft } from "lucide-react";

export function TeacherBackLink() {
  return (
    <Link
      href="/professor"
      className="text-primary hover:bg-primary/8 focus-visible:ring-ring/40 -ml-3 inline-flex min-h-11 items-center gap-0.5 self-start rounded-full pr-3 pl-2 text-sm font-semibold transition-colors outline-none focus-visible:ring-[3px]"
    >
      <ChevronLeft className="size-5" aria-hidden />
      Voltar
    </Link>
  );
}
