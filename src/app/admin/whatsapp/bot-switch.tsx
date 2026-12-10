"use client";

import { useOptimistic, useTransition } from "react";

import { toast } from "@/lib/toast";
import { setBotEnabled } from "@/server/actions/whatsapp";

/** Kill switch do bot (app_settings.bot_enabled), com confirmação para pausar. */
export function BotSwitch({ enabled }: { enabled: boolean }) {
  const [on, setOn] = useOptimistic(enabled);
  const [pending, start] = useTransition();

  function toggle(next: boolean) {
    if (!next && !window.confirm("Pausar o bot? Nada sai da fila, nem as respostas, até você ligar de novo.")) return;
    start(async () => {
      setOn(next);
      const res = await setBotEnabled(next);
      if (res.ok) toast.success(res.message ?? "Pronto.");
      else toast.error(res.message ?? "Não foi possível mudar o estado do bot.");
    });
  }

  return (
    <label htmlFor="bot-enabled" className="flex min-h-11 cursor-pointer items-center gap-3">
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-[0.95rem] font-semibold">{on ? "Bot ligado" : "Bot pausado"}</span>
        <span className="text-muted-foreground text-[0.8rem] text-pretty">
          {on
            ? "A fila anda e o bot responde no grupo e no privado. Pause se o número receber alerta do WhatsApp."
            : "Nada é enviado. As mensagens esperam na fila; respostas com mais de 30 minutos são descartadas."}
        </span>
      </span>
      <input
        id="bot-enabled"
        type="checkbox"
        role="switch"
        checked={on}
        disabled={pending}
        aria-busy={pending || undefined}
        onChange={(e) => toggle(e.target.checked)}
        className={[
          "bg-muted-foreground/25 checked:bg-primary relative h-7 w-12 shrink-0 cursor-pointer appearance-none rounded-full outline-none",
          "transition-[background-color,box-shadow] duration-200 motion-reduce:transition-none disabled:opacity-60",
          "before:absolute before:top-0.5 before:left-0.5 before:size-6 before:rounded-full before:bg-white",
          "before:shadow-[0_1px_3px_oklch(0_0_0/25%)] before:transition-transform before:duration-200 before:ease-(--ease-out-soft)",
          "checked:before:translate-x-5 motion-reduce:before:transition-none",
          "focus-visible:ring-ring/40 focus-visible:ring-[3px]",
        ].join(" ")}
      />
    </label>
  );
}
