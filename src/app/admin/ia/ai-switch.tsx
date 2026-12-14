"use client";

import { useOptimistic, useTransition } from "react";

import { toast } from "@/lib/toast";
import { setAiEnabled } from "@/server/actions/ia";

/** Liga/desliga as respostas livres da IA (app_settings.bot_ai_enabled). */
export function AiSwitch({ enabled }: { enabled: boolean }) {
  const [on, setOn] = useOptimistic(enabled);
  const [pending, start] = useTransition();

  function toggle(next: boolean) {
    start(async () => {
      setOn(next);
      const res = await setAiEnabled(next);
      if (res.ok) toast.success(res.message ?? "Pronto.");
      else toast.error(res.message ?? "Não foi possível mudar a IA.");
    });
  }

  return (
    <label htmlFor="ai-enabled" className="flex min-h-11 cursor-pointer items-center gap-3">
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-[0.95rem] font-semibold">{on ? "IA ligada" : "IA desligada"}</span>
        <span className="text-muted-foreground text-[0.8rem] text-pretty">
          {on
            ? "Perguntas livres são respondidas com os dados do portal."
            : "O bot responde só os atalhos (provas, aulas, câmbio, mensalidade) e o menu."}
        </span>
      </span>
      <input
        id="ai-enabled"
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
