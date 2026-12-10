"use client";

import { useState, useTransition } from "react";
import { Loader2, Trash2 } from "lucide-react";

import { SubjectTile } from "@/components/schedule/subject-tile";
import { Button } from "@/components/ui/button";
import { relativeDayLabel } from "@/lib/calendar/dates";
import type { SubjectColor } from "@/lib/schedule/colors";
import { toast } from "@/lib/toast";
import { deleteAbsence, restoreAbsence } from "@/server/actions/absences";

export type HistoryItem = {
  id: string;
  day: string;
  quantity: number;
  subjectName: string;
  color: SubjectColor;
};

const PAGE = 15;

/** Histórico das faltas lançadas (mais recentes primeiro), com apagar + Desfazer. */
export function AbsenceHistory({ items, today }: { items: HistoryItem[]; today: string }) {
  const [shown, setShown] = useState(PAGE);
  const [busy, setBusy] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function remove(item: HistoryItem) {
    setBusy(item.id);
    startTransition(async () => {
      const res = await deleteAbsence(item.id);
      setBusy(null);
      if (!res.ok || !res.snapshot) {
        toast.error(res.message ?? "Não foi possível apagar.");
        return;
      }
      const snapshot = res.snapshot;
      toast.success(`Falta de ${item.subjectName} apagada.`, {
        action: {
          label: "Desfazer",
          onClick: () =>
            startTransition(async () => {
              const back = await restoreAbsence(snapshot);
              if (back.ok) toast({ title: back.message ?? "Falta de volta." });
              else toast.error(back.message ?? "Não foi possível desfazer.");
            }),
        },
      });
    });
  }

  return (
    <div className="flex flex-col gap-2">
      <ul className="surface squircle flex flex-col overflow-hidden rounded-2xl">
        {items.slice(0, shown).map((item) => (
          <li key={item.id} className="group/li flex items-center gap-3 pl-4">
            <SubjectTile name={item.subjectName} color={item.color} className="size-9 rounded-lg text-[0.72rem]" />
            <div className="flex min-h-14 min-w-0 flex-1 items-center gap-2 self-stretch py-2 pr-2 group-not-first/li:border-t">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{item.subjectName}</p>
                <p className="text-muted-foreground text-xs">
                  <time dateTime={item.day}>{relativeDayLabel(item.day, today)}</time>
                  {", "}
                  <span data-numeric>
                    {item.quantity} {item.quantity === 1 ? "aula" : "aulas"}
                  </span>
                </p>
              </div>
              <Button
                size="icon"
                variant="ghost"
                className="text-muted-foreground hover:text-destructive"
                disabled={pending && busy === item.id}
                onClick={() => remove(item)}
                aria-label={`Apagar falta de ${item.subjectName} em ${relativeDayLabel(item.day, today)}`}
              >
                {pending && busy === item.id ? (
                  <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden />
                ) : (
                  <Trash2 aria-hidden />
                )}
              </Button>
            </div>
          </li>
        ))}
      </ul>
      {items.length > shown ? (
        <Button variant="ghost" className="text-primary self-center" onClick={() => setShown((n) => n + PAGE)}>
          Mostrar mais {Math.min(PAGE, items.length - shown)}
        </Button>
      ) : null}
    </div>
  );
}
