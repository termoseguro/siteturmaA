"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { CalendarPlus, ChevronRight, Contact, UserRoundPen, X } from "lucide-react";

const STORAGE_KEY = "portal:primeiros-passos-fechado";
const listeners = new Set<() => void>();

function subscribe(cb: () => void) {
  listeners.add(cb);
  window.addEventListener("storage", cb);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
}

function isDismissed() {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

/**
 * "Primeiros passos" para quem acabou de entrar. Fechar fica guardado só neste
 * aparelho (localStorage). No servidor não aparece; surge depois de carregar,
 * para não piscar para quem já fechou.
 */
export function FirstStepsCard({ base }: { base: string }) {
  const dismissed = useSyncExternalStore(subscribe, isDismissed, () => true);
  if (dismissed) return null;

  function close() {
    try {
      window.localStorage.setItem(STORAGE_KEY, "1");
    } catch {
      // Sem localStorage (modo privado antigo): fecha só agora.
    }
    listeners.forEach((l) => l());
  }

  const steps = [
    { href: "/perfil/editar", icon: UserRoundPen, title: "Confira sua foto e seu WhatsApp", hint: "Assim os colegas te reconhecem" },
    { href: `${base}/carometro`, icon: Contact, title: "Veja quem é quem no Carômetro", hint: "Rostos e nomes da turma" },
    { href: `${base}/calendario`, icon: CalendarPlus, title: "Ative a agenda no celular", hint: "Provas e entregas no seu calendário" },
  ];

  return (
    <section aria-labelledby="primeiros-passos" className="surface squircle relative flex flex-col gap-3 rounded-2xl p-4 pt-3.5">
      <button
        type="button"
        onClick={close}
        aria-label="Fechar primeiros passos"
        className="text-muted-foreground hover:text-foreground hover:bg-accent focus-visible:ring-ring/40 absolute top-1.5 right-1.5 grid size-11 place-items-center rounded-full transition-colors outline-none focus-visible:ring-[3px]"
      >
        <X className="size-5" aria-hidden />
      </button>
      <div className="pr-10">
        <h2 id="primeiros-passos" className="text-lg leading-tight font-bold tracking-[-0.02em]">
          Bem-vindo ao portal da turma
        </h2>
        <p className="text-muted-foreground mt-1 text-sm">
          Aqui chegam os avisos da representação, as provas e os horários. Comece por aqui:
        </p>
      </div>
      <ol className="-mx-2 flex flex-col">
        {steps.map(({ href, icon: Icon, title, hint }) => (
          <li key={href}>
            <Link
              href={href}
              className="hover:bg-accent/70 focus-visible:ring-ring/40 flex min-h-14 items-center gap-3 rounded-xl px-2 py-2 transition-colors outline-none focus-visible:ring-[3px]"
            >
              <span className="bg-secondary text-primary grid size-9 shrink-0 place-items-center rounded-xl">
                <Icon className="size-[1.1rem]" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[0.95rem] leading-snug font-semibold">{title}</span>
                <span className="text-muted-foreground block text-sm leading-snug">{hint}</span>
              </span>
              <ChevronRight className="text-muted-foreground/60 size-4 shrink-0" aria-hidden />
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
