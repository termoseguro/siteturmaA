import type { Viewport } from "next";
import Link from "next/link";
import { GraduationCap, LogOut } from "lucide-react";

import { SubmitButton } from "@/components/forms/submit-button";
import { Toaster } from "@/components/ui/toaster";
import { publicEnv } from "@/lib/env";
import { signOut } from "@/server/actions/auth";

export const viewport: Viewport = { viewportFit: "cover" };

/**
 * Área do professor: separada do portal dos alunos, com o mínimo de coisa na tela.
 * Quem chega aqui muitas vezes nunca usou o portal: nada de menus escondidos.
 */
export default function ProfessorLayout({ children }: LayoutProps<"/professor">) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="glass sticky top-0 z-40 border-b border-border/60 pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex max-w-xl items-center gap-3 px-4 py-2.5">
          <Link
            href="/professor"
            className="focus-visible:ring-ring/40 flex min-w-0 flex-1 items-center gap-2.5 rounded-xl outline-none focus-visible:ring-[3px]"
          >
            <span className="bg-brand squircle grid size-10 shrink-0 place-items-center rounded-xl text-white">
              <GraduationCap className="size-5" aria-hidden />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-[1.05rem] leading-tight font-extrabold tracking-[-0.02em]">
                Área do professor
              </span>
              <span className="text-muted-foreground block truncate text-[0.8rem]">{publicEnv.NEXT_PUBLIC_APP_NAME}</span>
            </span>
          </Link>
          <form action={signOut}>
            <SubmitButton variant="ghost" size="sm" pendingText="Saindo...">
              <LogOut aria-hidden />
              Sair
            </SubmitButton>
          </form>
        </div>
      </header>
      <main className="mx-auto w-full max-w-xl flex-1 px-4 pt-6 pb-[max(3rem,env(safe-area-inset-bottom))]">{children}</main>
      <Toaster />
    </div>
  );
}
