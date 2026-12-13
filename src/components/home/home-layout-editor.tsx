"use client";

import { useActionState, useState } from "react";
import { ArrowDown, ArrowUp, Plus, X } from "lucide-react";

import { QUICK_ACTION_TONES } from "@/components/brand/quick-action";
import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { ShortcutIcon } from "@/components/home/shortcut-icon";
import { initialActionState } from "@/lib/forms";
import {
  HOME_BLOCKS,
  HOME_SHORTCUTS,
  HOME_SHORTCUT_IDS,
  MAX_SHORTCUTS,
  type HomeLayout,
  type HomeShortcutId,
} from "@/lib/home-layout";
import { cn } from "@/lib/utils";
import { saveHomeLayout } from "@/server/actions/home";

/** Troca o item `i` de lugar com o vizinho (`dir` = -1 sobe, +1 desce). */
function move<T>(list: T[], i: number, dir: -1 | 1): T[] {
  const j = i + dir;
  if (j < 0 || j >= list.length) return list;
  const next = [...list];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}

function MiniIcon({ id }: { id: HomeShortcutId }) {
  return (
    <span
      className={cn(
        "squircle grid size-9 shrink-0 place-items-center rounded-[0.7rem] bg-linear-to-br text-white [&_svg]:size-[1.1rem]",
        QUICK_ACTION_TONES[HOME_SHORTCUTS[id].tone],
      )}
    >
      <ShortcutIcon id={id} />
    </span>
  );
}

const iconBtn =
  "text-muted-foreground hover:bg-accent hover:text-foreground grid size-11 shrink-0 place-items-center rounded-full transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40 disabled:pointer-events-none disabled:opacity-30 [&_svg]:size-[1.1rem]";

/** Botões "subir/descer" de uma linha. */
function MoveButtons({ label, index, total, onMove }: { label: string; index: number; total: number; onMove: (dir: -1 | 1) => void }) {
  return (
    <span className="-mr-2 flex shrink-0">
      <button type="button" className={iconBtn} disabled={index === 0} onClick={() => onMove(-1)} aria-label={`Subir ${label}`}>
        <ArrowUp aria-hidden />
      </button>
      <button type="button" className={iconBtn} disabled={index === total - 1} onClick={() => onMove(1)} aria-label={`Descer ${label}`}>
        <ArrowDown aria-hidden />
      </button>
    </span>
  );
}

export function HomeLayoutEditor({ initial }: { initial: HomeLayout }) {
  const [state, action] = useActionState(saveHomeLayout, initialActionState);
  const [blocks, setBlocks] = useState(initial.blocks);
  const [shortcuts, setShortcuts] = useState(initial.shortcuts);
  const shortcutsVisible = blocks.find((b) => b.id === "atalhos")?.visible !== false;
  const available = HOME_SHORTCUT_IDS.filter((id) => !shortcuts.includes(id));
  const full = shortcuts.length >= MAX_SHORTCUTS;
  const layout: HomeLayout = { blocks, shortcuts };

  return (
    <form action={action} className="flex flex-col gap-7">
      <input type="hidden" name="layout" value={JSON.stringify(layout)} />

      {/* Blocos */}
      <section aria-labelledby="blocos-titulo" className="flex flex-col gap-2">
        <div className="px-4">
          <h2 id="blocos-titulo" className="text-muted-foreground text-sm font-semibold">
            Blocos do início
          </h2>
          <p className="text-muted-foreground/80 text-[0.8rem]">Ligue, desligue e mude a ordem. A saudação fica sempre no topo.</p>
        </div>
        <ol className="surface squircle divide-border/70 divide-y rounded-2xl">
          {blocks.map((b, i) => {
            const meta = HOME_BLOCKS[b.id];
            const inputId = `bloco-${b.id}`;
            return (
              <li key={b.id} className={cn("flex items-center gap-3 py-2.5 pr-4 pl-4", !b.visible && "bg-muted/30")}>
                <input
                  id={inputId}
                  type="checkbox"
                  role="switch"
                  checked={b.visible}
                  onChange={(e) =>
                    setBlocks((list) => list.map((x) => (x.id === b.id ? { ...x, visible: e.target.checked } : x)))
                  }
                  aria-describedby={`${inputId}-desc`}
                  className={cn(
                    "bg-muted-foreground/25 checked:bg-primary relative h-7 w-12 shrink-0 cursor-pointer appearance-none rounded-full outline-none",
                    "transition-[background-color,box-shadow] duration-200 motion-reduce:transition-none",
                    "before:absolute before:top-0.5 before:left-0.5 before:size-6 before:rounded-full before:bg-white",
                    "before:shadow-[0_1px_3px_oklch(0_0_0/25%)] before:transition-transform before:duration-200 before:ease-(--ease-out-soft)",
                    "checked:before:translate-x-5 motion-reduce:before:transition-none",
                    "focus-visible:ring-ring/40 focus-visible:ring-[3px]",
                  )}
                />
                <label htmlFor={inputId} className="flex min-w-0 flex-1 cursor-pointer flex-col gap-0.5">
                  <span className={cn("text-[0.95rem] leading-snug font-semibold", !b.visible && "text-muted-foreground")}>
                    {meta.label}
                  </span>
                  <span id={`${inputId}-desc`} className="text-muted-foreground text-[0.8rem] leading-snug text-pretty">
                    {meta.hint}
                  </span>
                </label>
                <MoveButtons label={meta.label} index={i} total={blocks.length} onMove={(dir) => setBlocks((l) => move(l, i, dir))} />
              </li>
            );
          })}
        </ol>
      </section>

      {/* Atalhos */}
      <section
        aria-labelledby="atalhos-titulo"
        className={cn("flex flex-col gap-2 transition-opacity", !shortcutsVisible && "opacity-60")}
      >
        <div className="flex items-end justify-between gap-3 px-4">
          <div className="min-w-0">
            <h2 id="atalhos-titulo" className="text-muted-foreground text-sm font-semibold">
              Seus atalhos
            </h2>
            <p className="text-muted-foreground/80 text-[0.8rem]">
              {shortcutsVisible ? "Na ordem em que aparecem na grade." : "O bloco de atalhos está desligado lá em cima."}
            </p>
          </div>
          <span data-numeric className="text-muted-foreground shrink-0 text-[0.8rem] font-semibold">
            {shortcuts.length}/{MAX_SHORTCUTS}
          </span>
        </div>

        {shortcuts.length > 0 ? (
          <ol className="surface squircle divide-border/70 divide-y rounded-2xl">
            {shortcuts.map((id, i) => {
              const label = HOME_SHORTCUTS[id].label;
              return (
                <li key={id} className="flex items-center gap-3 py-1.5 pr-4 pl-3">
                  <button
                    type="button"
                    onClick={() => setShortcuts((l) => l.filter((x) => x !== id))}
                    aria-label={`Tirar ${label} dos atalhos`}
                    className={cn(iconBtn, "-ml-1 hover:text-destructive")}
                  >
                    <X aria-hidden />
                  </button>
                  <MiniIcon id={id} />
                  <span className="min-w-0 flex-1 truncate text-[0.95rem] font-semibold">{label}</span>
                  <MoveButtons label={label} index={i} total={shortcuts.length} onMove={(dir) => setShortcuts((l) => move(l, i, dir))} />
                </li>
              );
            })}
          </ol>
        ) : (
          <p className="surface squircle text-muted-foreground rounded-2xl p-5 text-center text-sm">
            Nenhum atalho escolhido. Adicione abaixo ou desligue o bloco de atalhos.
          </p>
        )}

        {available.length > 0 ? (
          <div className="mt-2 flex flex-col gap-2">
            <h3 className="text-muted-foreground px-4 text-[0.8rem] font-semibold">
              {full ? `Limite de ${MAX_SHORTCUTS} atalhos. Tire um para trocar.` : "Toque para adicionar"}
            </h3>
            <ul className="flex flex-wrap gap-2">
              {available.map((id) => (
                <li key={id}>
                  <button
                    type="button"
                    disabled={full}
                    onClick={() => setShortcuts((l) => [...l, id])}
                    className="bg-card hover:border-primary/40 hover:bg-primary/6 focus-visible:ring-ring/40 inline-flex h-11 items-center gap-2 rounded-full border pr-3.5 pl-1.5 text-sm font-semibold transition-colors outline-none focus-visible:ring-[3px] disabled:opacity-40"
                  >
                    <span
                      className={cn(
                        "grid size-8 place-items-center rounded-full bg-linear-to-br text-white [&_svg]:size-4",
                        QUICK_ACTION_TONES[HOME_SHORTCUTS[id].tone],
                      )}
                    >
                      <ShortcutIcon id={id} />
                    </span>
                    {HOME_SHORTCUTS[id].label}
                    <Plus className="text-muted-foreground size-4" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </section>

      <div className="glass sticky bottom-0 z-10 -mx-5 flex flex-col gap-2 px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <FormMessage state={state} />
        <SubmitButton size="lg" className="h-14 w-full text-base" pendingText="Salvando...">
          Salvar meu início
        </SubmitButton>
        <SubmitButton
          name="reset"
          value="1"
          variant="ghost"
          size="sm"
          className="text-muted-foreground mx-auto"
          formNoValidate
        >
          Voltar ao padrão
        </SubmitButton>
      </div>
    </form>
  );
}
