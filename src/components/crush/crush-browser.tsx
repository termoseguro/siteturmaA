"use client";

import { startTransition, useEffect, useMemo, useRef, useState, useTransition, type FormEvent } from "react";
import { Ban, Flag, Heart, MoreHorizontal, RotateCcw, Sparkles } from "lucide-react";

import { useIdempotentAction } from "@/components/admin/use-idempotent-action";
import { Field } from "@/components/forms/field";
import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { Avatar, avatarGradient, initials } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useSheetDrag } from "@/components/ui/use-sheet-drag";
import { COMMITTED, relationshipLabel, type RelationshipStatus } from "@/lib/relationship";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { blockCrush, poke, reportCrush } from "@/server/actions/crush";
import { INTENT_LABEL, notify, spin, type Intent } from "./crush-client";

export type CrushCandidate = {
  id: string;
  name: string;
  avatarUrl: string | null;
  intent: Intent;
  poked: boolean;
  bio: string | null;
  interests: string[];
  relationship: string | null;
  isNew: boolean;
};

type IntentFilter = "todos" | "namoro" | "amizade";

const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? name;
const norm = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("pt-BR").trim();

/**
 * Lista do Crush: filtros, cartões com foto grande, cutucada com retorno imediato,
 * folha de opções (bloquear/denunciar) e a comemoração quando dá match.
 */
export function CrushBrowser({
  people,
  pokesLeft,
  me,
}: {
  people: CrushCandidate[];
  pokesLeft: number;
  me: { name: string; avatarUrl: string | null; interests: string[] };
}) {
  const [intentFilter, setIntentFilter] = useState<IntentFilter>("todos");
  const [onlyFree, setOnlyFree] = useState(false);
  const [onlyNew, setOnlyNew] = useState(false);
  const [pokedNow, setPokedNow] = useState<Set<string>>(new Set());
  const [left, setLeft] = useState(pokesLeft);
  const [options, setOptions] = useState<CrushCandidate | null>(null);
  const [match, setMatch] = useState<CrushCandidate | null>(null);

  // O servidor manda o número certo depois de cada cutucada (revalidate).
  const [serverLeft, setServerLeft] = useState(pokesLeft);
  if (pokesLeft !== serverLeft) {
    setServerLeft(pokesLeft);
    setLeft(pokesLeft);
  }

  const mine = useMemo(() => new Set(me.interests.map(norm)), [me.interests]);

  const visible = useMemo(() => {
    const list = people.filter((p) => {
      const poked = p.poked || pokedNow.has(p.id);
      if (intentFilter !== "todos" && p.intent !== intentFilter && p.intent !== "tanto_faz") return false;
      if (onlyFree && p.relationship && COMMITTED.has(p.relationship as RelationshipStatus)) return false;
      if (onlyNew && poked) return false;
      return true;
    });
    // Quem você ainda não cutucou vem primeiro.
    return list.sort((a, b) => Number(a.poked || pokedNow.has(a.id)) - Number(b.poked || pokedNow.has(b.id)));
  }, [people, pokedNow, intentFilter, onlyFree, onlyNew]);

  const filtered = intentFilter !== "todos" || onlyFree || onlyNew;

  function onPoked(person: CrushCandidate, res: { ok?: boolean; match?: boolean; message?: string }) {
    if (!res.ok) {
      setPokedNow((s) => {
        const next = new Set(s);
        next.delete(person.id);
        return next;
      });
      setLeft((n) => n + 1);
      notify(res);
      return;
    }
    if (res.match) setMatch(person);
    else toast.success(res.message ?? "Cutucada enviada em segredo.");
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2.5">
        <div role="radiogroup" aria-label="Filtrar pelo que a pessoa procura" className="bg-muted grid grid-cols-3 gap-1 rounded-xl p-1">
          {(["todos", "namoro", "amizade"] as const).map((k) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={intentFilter === k}
              onClick={() => setIntentFilter(k)}
              className={cn(
                "focus-visible:ring-ring/40 min-h-10 rounded-lg text-sm transition-colors outline-none focus-visible:ring-[3px]",
                intentFilter === k ? "bg-card shadow-card text-foreground font-bold" : "text-muted-foreground font-semibold",
              )}
            >
              {k === "todos" ? "Todos" : INTENT_LABEL[k]}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <Toggle pressed={onlyFree} onChange={setOnlyFree}>
            Só quem está livre
          </Toggle>
          <Toggle pressed={onlyNew} onChange={setOnlyNew}>
            Ainda não cutuquei
          </Toggle>
        </div>
      </div>

      {visible.length ? (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {visible.map((p) => (
            <CrushCard
              key={p.id}
              person={p}
              poked={p.poked || pokedNow.has(p.id)}
              outOfPokes={left <= 0}
              shared={p.interests.filter((i) => mine.has(norm(i)))}
              onPoke={() => {
                setPokedNow((s) => new Set(s).add(p.id));
                setLeft((n) => Math.max(0, n - 1));
              }}
              onResult={(res) => onPoked(p, res)}
              onOptions={() => setOptions(p)}
            />
          ))}
        </ul>
      ) : (
        <div className="surface squircle flex flex-col items-center gap-3 rounded-3xl px-5 py-8 text-center">
          <p className="font-bold">{filtered ? "Ninguém com esses filtros" : "Você já viu todo mundo"}</p>
          <p className="text-muted-foreground max-w-xs text-sm text-pretty">
            {filtered ? "Tire algum filtro para ver mais gente." : "Quando mais gente da turma entrar, aparece aqui."}
          </p>
          {filtered ? (
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setIntentFilter("todos");
                setOnlyFree(false);
                setOnlyNew(false);
              }}
            >
              <RotateCcw aria-hidden /> Limpar filtros
            </Button>
          ) : null}
        </div>
      )}

      <OptionsSheet person={options} onClose={() => setOptions(null)} />
      <MatchMoment person={match} me={me} onClose={() => setMatch(null)} />
    </div>
  );
}

function Toggle({ pressed, onChange, children }: { pressed: boolean; onChange: (v: boolean) => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={() => onChange(!pressed)}
      className={cn(
        "focus-visible:ring-ring/40 inline-flex h-9 items-center rounded-full border px-3.5 text-sm font-semibold transition-colors outline-none focus-visible:ring-[3px]",
        pressed ? "border-primary/50 bg-primary/8 text-primary" : "text-muted-foreground hover:bg-accent",
      )}
    >
      {children}
    </button>
  );
}

function CrushCard({
  person: p,
  poked,
  outOfPokes,
  shared,
  onPoke,
  onResult,
  onOptions,
}: {
  person: CrushCandidate;
  poked: boolean;
  outOfPokes: boolean;
  shared: string[];
  onPoke: () => void;
  onResult: (res: { ok?: boolean; match?: boolean; message?: string }) => void;
  onOptions: () => void;
}) {
  const [pending, start] = useTransition();
  const [pop, setPop] = useState(false);
  const rel = relationshipLabel(p.relationship);
  const first = firstName(p.name);

  return (
    <li className="surface squircle flex flex-col overflow-hidden rounded-3xl">
      <div className="relative aspect-[4/5] overflow-hidden" style={{ backgroundImage: avatarGradient(p.name) }}>
        {p.avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- URL assinada do Supabase
          <img src={p.avatarUrl} alt="" loading="lazy" decoding="async" className="absolute inset-0 size-full object-cover" />
        ) : (
          <span aria-hidden className="absolute inset-0 grid place-items-center text-5xl font-extrabold tracking-tight text-white/90">
            {initials(p.name)}
          </span>
        )}
        <span aria-hidden className="absolute inset-x-0 bottom-0 h-2/3 bg-linear-to-t from-black/70 via-black/25 to-transparent" />
        {p.isNew ? (
          <span className="bg-highlight absolute top-2.5 left-2.5 rounded-full px-2 py-0.5 text-xs font-bold text-white shadow-sm">Novo</span>
        ) : null}
        <button
          type="button"
          onClick={onOptions}
          aria-label={`Opções sobre ${p.name}`}
          className="hit-slop focus-visible:ring-ring/60 absolute top-2 right-2 grid size-8 place-items-center rounded-full bg-black/35 text-white backdrop-blur-sm transition-colors outline-none hover:bg-black/50 focus-visible:ring-[3px] [&_svg]:size-4"
        >
          <MoreHorizontal aria-hidden />
        </button>
        <div className="absolute inset-x-0 bottom-0 flex flex-col gap-0.5 p-3 text-white">
          <p className="truncate text-[1.05rem] leading-tight font-extrabold tracking-[-0.02em]" title={p.name}>
            {p.name}
          </p>
          <p className="text-xs font-semibold text-white/85">
            {INTENT_LABEL[p.intent]}
            {rel ? ` · ${rel}` : ""}
          </p>
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-2.5 p-3">
        {shared.length ? (
          <p className="text-primary flex items-start gap-1 text-xs font-semibold text-pretty">
            <Sparkles className="mt-px size-3.5 shrink-0" aria-hidden />
            <span>Vocês curtem {shared.slice(0, 2).join(" e ")}</span>
          </p>
        ) : p.bio ? (
          <p className="text-muted-foreground line-clamp-2 text-xs text-pretty">{p.bio}</p>
        ) : null}

        <div className="mt-auto">
          {poked ? (
            <p className="bg-secondary text-primary flex h-11 items-center justify-center gap-1.5 rounded-xl text-sm font-bold">
              <Heart className={cn("size-4 fill-current", pop && "animate-[crush-pop_520ms_var(--ease-spring)] motion-reduce:animate-none")} aria-hidden />
              Cutucado
            </p>
          ) : (
            <Button
              className="h-11 w-full"
              disabled={pending || outOfPokes}
              aria-label={outOfPokes ? `Sem cutucadas hoje` : `Cutucar ${first}`}
              onClick={() => {
                setPop(true);
                onPoke();
                start(async () => onResult(await poke(p.id)));
              }}
            >
              {pending ? spin : <Heart aria-hidden />} {outOfPokes ? "Amanhã tem mais" : "Cutucar"}
            </Button>
          )}
        </div>
      </div>
    </li>
  );
}

/** Folha (celular) / cartão (telas largas) com bloquear e denunciar. */
function OptionsSheet({ person, onClose }: { person: CrushCandidate | null; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [shown, setShown] = useState<CrushCandidate | null>(person);
  const [mode, setMode] = useState<"menu" | "block" | "report">("menu");
  const [pending, start] = useTransition();
  if (person && person !== shown) {
    setShown(person);
    setMode("menu");
  }

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (person && !dialog.open) dialog.showModal();
    if (!person && dialog.open) dialog.close();
  }, [person]);

  const drag = useSheetDrag({ onDismiss: () => ref.current?.close() });
  const p = shown;
  const close = () => ref.current?.close();

  return (
    <dialog
      ref={ref}
      aria-labelledby="crush-opcoes-titulo"
      onClose={() => {
        drag.reset();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) e.currentTarget.close();
      }}
      style={drag.style}
      className={sheetClass(drag.dragging)}
    >
      {p ? (
        <div className="flex flex-col gap-4 px-5 pt-2 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:pt-5">
          <div {...drag.handlers} className="-mx-5 -mt-2 flex cursor-grab touch-none justify-center pt-2 pb-1 select-none sm:hidden">
            <span aria-hidden className="bg-muted-foreground/30 block h-1.5 w-10 rounded-full" />
          </div>
          <div className="flex items-center gap-3">
            <Avatar name={p.name} src={p.avatarUrl} size="lg" decorative />
            <div className="min-w-0">
              <h2 id="crush-opcoes-titulo" className="truncate text-lg font-extrabold tracking-[-0.02em]">
                {p.name}
              </h2>
              <p className="text-muted-foreground text-sm">Nada disso avisa a pessoa.</p>
            </div>
          </div>

          {mode === "menu" ? (
            <div className="flex flex-col gap-2">
              <Button variant="outline" className="justify-start" onClick={() => setMode("block")}>
                <Ban aria-hidden /> Bloquear
              </Button>
              <Button variant="ghost" className="text-destructive justify-start" onClick={() => setMode("report")}>
                <Flag aria-hidden /> Denunciar à representação
              </Button>
              <Button variant="ghost" onClick={close}>
                Fechar
              </Button>
            </div>
          ) : null}

          {mode === "block" ? (
            <div className="flex flex-col gap-3">
              <p className="text-sm text-pretty">
                Vocês deixam de se ver aqui e as cutucadas entre vocês somem. Para desbloquear, fale com a representação.
              </p>
              <div className="flex gap-2">
                <Button
                  variant="destructive"
                  disabled={pending}
                  onClick={() =>
                    start(async () => {
                      const res = await blockCrush(p.id);
                      notify(res);
                      if (res.ok) close();
                    })
                  }
                >
                  {pending ? spin : <Ban aria-hidden />} Bloquear {firstName(p.name)}
                </Button>
                <Button variant="ghost" onClick={() => setMode("menu")}>
                  Voltar
                </Button>
              </div>
            </div>
          ) : null}

          {mode === "report" ? <ReportForm personId={p.id} name={p.name} onBack={() => setMode("menu")} onDone={close} /> : null}
        </div>
      ) : null}
    </dialog>
  );
}

function ReportForm({ personId, name, onBack, onDone }: { personId: string; name: string; onBack: () => void; onDone: () => void }) {
  const [state, action, pending] = useIdempotentAction(reportCrush);
  const err = state.fieldErrors ?? {};
  useEffect(() => {
    if (state.ok) {
      toast.success(state.message ?? "Enviado.");
      onDone();
    }
  }, [state, onDone]);
  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(() => action(formData));
  }
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3">
      <input type="hidden" name="reported_id" value={personId} />
      <Field
        id={`reason-${personId}`}
        label={`O que aconteceu com ${firstName(name)}?`}
        error={err.reason}
        hint="Vai só para a representação. A pessoa fica bloqueada para você na hora."
      >
        <Textarea id={`reason-${personId}`} name="reason" rows={3} maxLength={500} required />
      </Field>
      <FormMessage state={state.ok ? {} : state} />
      <div className="flex gap-2">
        <SubmitButton pending={pending} pendingText="Enviando…" variant="destructive">
          Enviar denúncia
        </SubmitButton>
        <Button type="button" variant="ghost" onClick={onBack}>
          Voltar
        </Button>
      </div>
    </form>
  );
}

/** O momento do match: os dois avatares se encontram sobre o gradiente da marca. */
function MatchMoment({
  person,
  me,
  onClose,
}: {
  person: CrushCandidate | null;
  me: { name: string; avatarUrl: string | null };
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [shown, setShown] = useState<CrushCandidate | null>(person);
  if (person && person !== shown) setShown(person);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (person && !dialog.open) dialog.showModal();
    if (!person && dialog.open) dialog.close();
  }, [person]);

  const p = shown;
  return (
    <dialog
      ref={ref}
      aria-labelledby="crush-match-titulo"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) e.currentTarget.close();
      }}
      className={cn(
        "bg-brand shadow-elevated squircle m-auto w-[min(92vw,24rem)] overflow-hidden rounded-[2rem] p-0 text-white",
        "transition-[scale,opacity,display,overlay] transition-discrete duration-400 ease-(--ease-spring) motion-reduce:transition-none",
        "scale-90 opacity-0 open:scale-100 open:opacity-100 starting:open:scale-90 starting:open:opacity-0",
        "backdrop:bg-black/0 open:backdrop:bg-black/60 starting:open:backdrop:bg-black/0 backdrop:transition-[background-color,display,overlay] backdrop:transition-discrete backdrop:duration-300",
      )}
    >
      {p ? (
        <div className="relative isolate flex flex-col items-center gap-5 px-6 pt-9 pb-6 text-center">
          <span aria-hidden className="pointer-events-none absolute -top-20 left-1/2 -z-10 size-64 -translate-x-1/2 rounded-full bg-white/20 blur-3xl" />
          <div className="flex items-center">
            <Avatar
              name={me.name}
              src={me.avatarUrl}
              size="2xl"
              decorative
              className="-rotate-6 ring-4 ring-white/90 motion-safe:animate-[crush-left_600ms_var(--ease-out-soft)_both]"
            />
            <span className="z-10 -mx-4 grid size-14 place-items-center rounded-full bg-white text-[oklch(0.58_0.21_15)] shadow-lg motion-safe:animate-[crush-pop_700ms_var(--ease-spring)_250ms_both]">
              <Heart className="size-7 fill-current" aria-hidden />
            </span>
            <Avatar
              name={p.name}
              src={p.avatarUrl}
              size="2xl"
              decorative
              className="rotate-6 ring-4 ring-white/90 motion-safe:animate-[crush-right_600ms_var(--ease-out-soft)_both]"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <h2 id="crush-match-titulo" className="text-[2rem] leading-none font-extrabold tracking-[-0.03em]">
              Deu match!
            </h2>
            <p className="text-pretty text-white/90">
              Você e {firstName(p.name)} se cutucaram. Agora é com vocês: o contato aparece em Matches.
            </p>
          </div>
          <Button
            size="lg"
            className="text-primary h-12 w-full bg-white hover:bg-white/90"
            onClick={() => {
              ref.current?.close();
              document.getElementById("matches")?.scrollIntoView({ behavior: "smooth", block: "start" });
            }}
          >
            Ver meus matches
          </Button>
        </div>
      ) : null}
    </dialog>
  );
}

function sheetClass(dragging: boolean) {
  return [
    "bg-card text-foreground shadow-elevated m-0 w-full max-w-none overflow-hidden p-0",
    "fixed inset-x-0 top-auto bottom-0 max-h-[88dvh] rounded-t-[1.75rem]",
    "sm:inset-0 sm:m-auto sm:h-fit sm:max-w-md sm:rounded-3xl",
    "transition-[translate,opacity,display,overlay] transition-discrete duration-300 ease-(--ease-out-soft) motion-reduce:transition-none",
    "translate-y-full open:translate-y-0 starting:open:translate-y-full",
    "sm:translate-y-3 sm:opacity-0 sm:open:translate-y-0 sm:open:opacity-100 sm:starting:open:translate-y-3 sm:starting:open:opacity-0",
    "backdrop:bg-black/0 open:backdrop:bg-black/50 starting:open:backdrop:bg-black/0",
    "backdrop:transition-[background-color,display,overlay] backdrop:transition-discrete backdrop:duration-300 motion-reduce:backdrop:transition-none",
    dragging ? "" : "[transition-property:translate,opacity,display,overlay,transform]",
  ].join(" ");
}
