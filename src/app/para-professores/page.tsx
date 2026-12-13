import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { CalendarPlus, Megaphone, ShieldCheck } from "lucide-react";

import { HeroCard } from "@/components/brand/hero-card";
import { Button } from "@/components/ui/button";
import { publicEnv } from "@/lib/env";

export const metadata: Metadata = { title: "Para professores" };
export const viewport: Viewport = { viewportFit: "cover" };

/** Página pública: o link que a representação manda para os professores. */
export default function ParaProfessoresPage() {
  const steps = [
    { icon: Megaphone, title: "Mande recados", text: "A turma recebe no portal e no grupo do WhatsApp, com seu nome e a matéria." },
    { icon: CalendarPlus, title: "Marque provas e entregas", text: "As datas entram no calendário da turma e na agenda do celular de cada aluno." },
    { icon: ShieldCheck, title: "Acesso conferido", text: "A representação da turma confere cada cadastro antes de liberar." },
  ];
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-1 flex-col gap-7 px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <HeroCard className="flex flex-col gap-3 p-7">
        <p className="text-sm font-semibold text-white/80">{publicEnv.NEXT_PUBLIC_APP_NAME}</p>
        <h1 className="text-[2.4rem] leading-[1] font-extrabold tracking-[-0.04em] text-balance">Área do professor</h1>
        <p className="text-[1.05rem] leading-snug font-medium text-white/85 text-pretty">
          Fale com a turma inteira de uma vez, sem depender de ninguém repassar.
        </p>
      </HeroCard>

      <ol className="flex flex-col gap-4">
        {steps.map(({ icon: Icon, title, text }) => (
          <li key={title} className="flex gap-4">
            <span className="bg-primary/10 text-primary grid size-11 shrink-0 place-items-center rounded-full">
              <Icon className="size-5" aria-hidden />
            </span>
            <span className="flex flex-col gap-0.5">
              <span className="font-bold">{title}</span>
              <span className="text-muted-foreground text-sm text-pretty">{text}</span>
            </span>
          </li>
        ))}
      </ol>

      <div className="mt-auto flex flex-col gap-3">
        <Button asChild variant="brand" size="lg" className="h-14 w-full text-base">
          <Link href="/login?next=/professor">Entrar ou criar cadastro</Link>
        </Button>
        <p className="text-muted-foreground text-center text-xs text-pretty">
          Use a conta Google ou receba um código no seu e-mail. Não precisa de senha.
        </p>
      </div>
    </main>
  );
}
