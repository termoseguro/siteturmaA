import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Check, Clock3, X } from "lucide-react";

import { SubmitButton } from "@/components/forms/submit-button";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { getCurrentProfile } from "@/lib/auth/guards";
import { signedAvatarUrls } from "@/lib/storage";
import { cn } from "@/lib/utils";
import { signOut } from "@/server/actions/auth";

export const metadata: Metadata = { title: "Cadastro em análise" };

export default async function AguardandoPage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role === "teacher") redirect("/professor");
  if (!profile.consent_at) redirect("/cadastro");
  if (profile.status === "approved") redirect("/");

  const rejected = profile.status === "rejected" || profile.status === "blocked";
  const urls = await signedAvatarUrls([profile.avatar_path]);
  const avatar = profile.avatar_path ? urls[profile.avatar_path] : undefined;
  const name = profile.display_name || profile.full_name;

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-1 flex-col items-center justify-center gap-8 px-5 pt-[max(2rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] text-center">
      <div className="relative">
        <Avatar
          name={name}
          src={avatar}
          size="2xl"
          decorative
          className={cn("shadow-elevated size-32 text-5xl ring-4 ring-background", rejected && "opacity-70 grayscale")}
        />
        <span
          aria-hidden
          className={cn(
            "ring-background absolute right-0 bottom-0 grid size-10 place-items-center rounded-full ring-4",
            rejected ? "bg-destructive text-white" : "bg-highlight text-highlight-foreground",
          )}
        >
          {rejected ? <X className="size-5" strokeWidth={2.4} /> : <Clock3 className="size-5" strokeWidth={2.2} />}
        </span>
      </div>

      <div className="flex flex-col items-center gap-3">
        <Badge variant={rejected ? "danger" : "warning"}>{rejected ? "Não aprovado" : "Em análise"}</Badge>
        <h1 className="text-[2rem] leading-[1.1] font-extrabold tracking-[-0.03em] text-balance">
          {rejected ? "Seu cadastro ficou de fora, por enquanto" : "Quase lá! Seu cadastro está com o delegado"}
        </h1>
        <p className="text-muted-foreground text-[0.95rem] text-pretty">
          {rejected
            ? "O delegado não aprovou este cadastro. Se achar que foi engano, é só falar com ele."
            : "Ele vai conferir seus dados. Assim que aprovar, o portal da turma abre pra você."}
        </p>
      </div>

      {!rejected ? (
        <ol className="surface squircle flex w-full flex-col rounded-2xl px-5 pt-5 text-left text-[0.95rem]" aria-label="Etapas">
          <Step state="done">Cadastro enviado</Step>
          <Step state="current">Delegado conferindo</Step>
          <Step state="todo" last>
            Acesso liberado
          </Step>
        </ol>
      ) : null}

      <div className="flex w-full flex-col items-center gap-1">
        {!rejected ? (
          <Link
            href="/aguardando"
            prefetch={false}
            className="text-primary hover:bg-primary/8 focus-visible:ring-ring/40 inline-flex min-h-11 items-center rounded-full px-4 text-sm font-semibold transition-colors outline-none focus-visible:ring-[3px]"
          >
            Já fui aprovado? Conferir de novo
          </Link>
        ) : null}
        <form action={signOut}>
          <SubmitButton variant="ghost" className="text-muted-foreground" pendingText="Saindo...">
            Sair
          </SubmitButton>
        </form>
      </div>
    </main>
  );
}

function Step({ state, last, children }: { state: "done" | "current" | "todo"; last?: boolean; children: ReactNode }) {
  return (
    <li className="flex gap-3" aria-current={state === "current" ? "step" : undefined}>
      <div className="flex flex-col items-center">
        <span
          className={cn(
            "flex size-7 shrink-0 items-center justify-center rounded-full border-2",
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
      <span className={cn("pb-5 leading-7", state === "todo" && "text-muted-foreground", state === "current" && "font-semibold")}>
        {children}
        <span className="sr-only">{state === "done" ? " (feito)" : state === "current" ? " (agora)" : " (próximo)"}</span>
      </span>
    </li>
  );
}
