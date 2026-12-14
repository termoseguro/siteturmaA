"use client";

import { useOptimistic, useTransition } from "react";

import { toast } from "@/lib/toast";
import { setAutomation } from "@/server/actions/ia";

export type AutomationRow = { kind: string; label: string; hint: string; enabled: boolean };

/** Um interruptor por disparo automático (app_settings.bot_automations). */
export function AutomationSwitches({ rows, readOnly = false }: { rows: AutomationRow[]; readOnly?: boolean }) {
  return (
    <ul className="surface squircle flex flex-col overflow-hidden rounded-2xl">
      {rows.map((r) => (
        <li key={r.kind} className="px-4 py-2 not-first:border-t">
          <AutomationSwitch row={r} readOnly={readOnly} />
        </li>
      ))}
    </ul>
  );
}

function AutomationSwitch({ row, readOnly }: { row: AutomationRow; readOnly: boolean }) {
  const [on, setOn] = useOptimistic(row.enabled);
  const [pending, start] = useTransition();
  const id = `auto-${row.kind}`;

  function toggle(next: boolean) {
    start(async () => {
      setOn(next);
      const res = await setAutomation(row.kind, next);
      if (res.ok) toast.success(res.message ?? "Pronto.");
      else toast.error(res.message ?? "Não foi possível mudar.");
    });
  }

  return (
    <label htmlFor={id} className="flex min-h-11 cursor-pointer items-center gap-3">
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-[0.95rem] font-semibold">{row.label}</span>
        <span className="text-muted-foreground text-[0.8rem] text-pretty">{row.hint}</span>
      </span>
      <input
        id={id}
        type="checkbox"
        role="switch"
        checked={on}
        disabled={pending || readOnly}
        title={readOnly ? "Só o admin liga e desliga" : undefined}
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
