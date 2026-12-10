import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Check, UserRound } from "lucide-react";

import { SubmitButton } from "@/components/forms/submit-button";
import { Tape } from "@/components/brand/paper-card";
import { Polaroid } from "@/components/brand/polaroid";
import { Stamp } from "@/components/brand/stamp";
import { getCurrentProfile } from "@/lib/auth/guards";
import { signedAvatarUrls } from "@/lib/storage";
import { cn } from "@/lib/utils";
import { signOut } from "@/server/actions/auth";

export const metadata: Metadata = { title: "Sua página está a caminho" };

export default async function AguardandoPage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (!profile.consent_at) redirect("/cadastro");
  if (profile.status === "approved") redirect("/");

  const rejected = profile.status === "rejected" || profile.status === "blocked";
  const urls = await signedAvatarUrls([profile.avatar_path]);
  const avatar = profile.avatar_path ? urls[profile.avatar_path] : undefined;
  const caption = profile.display_name || profile.full_name.trim().split(/\s+/)[0];

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-1 flex-col items-center justify-center gap-8 px-5 pt-[max(2rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] text-center">
      <div className="relative">
        <Polaroid
          tilt="right"
          caption={<span className="text-2xl">{caption}</span>}
          className={cn(
            "w-52 origin-top p-3 pb-4",
            // A polaroid "balança" de leve enquanto é colada (desligado com reduced motion).
            !rejected && "motion-safe:animate-[sway_4s_ease-in-out_infinite]",
            rejected && "opacity-70 grayscale",
          )}
        >
          {avatar ? (
            // eslint-disable-next-line @next/next/no-img-element -- URL assinada temporária
            <img src={avatar} alt="" className="size-full object-cover" />
          ) : (
            <span className="text-muted-foreground flex size-full items-center justify-center">
              <UserRound className="size-16 opacity-40" strokeWidth={1.25} aria-hidden />
            </span>
          )}
        </Polaroid>
        {!rejected ? <Tape className="z-10" /> : null}
        <Stamp tone={rejected ? "destructive" : "primary"} className="bg-background/80 absolute -right-6 -bottom-3 rotate-[-8deg]">
          {rejected ? "Não aprovado" : "Em análise"}
        </Stamp>
      </div>

      <div className="flex flex-col gap-2">
        <h1 className="font-display text-3xl leading-tight text-balance">
          {rejected ? "Sua página ficou de fora, por enquanto" : "Sua página está sendo colada no álbum"}
        </h1>
        <p className="text-muted-foreground text-pretty">
          {rejected
            ? "O delegado não aprovou este cadastro. Se achar que foi engano, é só falar com ele."
            : "O delegado vai conferir seus dados. Assim que ele aprovar, o álbum da turma abre pra você."}
        </p>
      </div>

      {!rejected ? (
        <ol className="flex w-full flex-col gap-0 text-left text-sm" aria-label="Etapas">
          <Step state="done">Página preenchida</Step>
          <Step state="current">Delegado conferindo</Step>
          <Step state="todo" last>
            Página no álbum
          </Step>
        </ol>
      ) : null}

      <div className="flex w-full flex-col items-center gap-1">
        {!rejected ? (
          <Link
            href="/aguardando"
            prefetch={false}
            className="text-primary inline-flex min-h-11 items-center rounded-md px-3 text-sm font-medium underline-offset-4 hover:underline"
          >
            Já fui aprovado? Conferir de novo
          </Link>
        ) : null}
        <form action={signOut}>
          <SubmitButton variant="ghost" className="text-muted-foreground h-11" pendingText="Saindo...">
            Sair
          </SubmitButton>
        </form>
      </div>

      {/* Balanço da polaroid: keyframes locais para não depender do CSS global. */}
      <style>{`@keyframes sway { 0%, 100% { rotate: 2deg; } 50% { rotate: -1deg; } }`}</style>
    </main>
  );
}

function Step({ state, last, children }: { state: "done" | "current" | "todo"; last?: boolean; children: ReactNode }) {
  return (
    <li className="flex gap-3" aria-current={state === "current" ? "step" : undefined}>
      <div className="flex flex-col items-center">
        <span
          className={cn(
            "flex size-6 shrink-0 items-center justify-center rounded-full border-2",
            state === "done" && "border-primary bg-primary text-primary-foreground",
            state === "current" && "border-primary text-primary",
            state === "todo" && "border-border text-muted-foreground",
          )}
        >
          {state === "done" ? <Check className="size-3.5" strokeWidth={3} aria-hidden /> : null}
          {state === "current" ? (
            <span className="bg-primary size-2 rounded-full motion-safe:animate-pulse" aria-hidden />
          ) : null}
        </span>
        {!last ? <span aria-hidden className={cn("my-1 w-0.5 flex-1", state === "done" ? "bg-primary" : "bg-border")} /> : null}
      </div>
      <span className={cn("pb-5 leading-6", state === "todo" && "text-muted-foreground", state === "current" && "font-medium")}>
        {children}
        <span className="sr-only">{state === "done" ? " (feito)" : state === "current" ? " (agora)" : " (próximo)"}</span>
      </span>
    </li>
  );
}
