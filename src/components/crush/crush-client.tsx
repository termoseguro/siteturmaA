"use client";

import { useState, useTransition, type ReactNode } from "react";
import { ChevronDown, Handshake, Heart, Loader2, Lock, LogOut, ShieldCheck, Sparkles, X } from "lucide-react";

import { RelationshipPicker } from "@/components/social/relationship-picker";
import { Button } from "@/components/ui/button";
import { relationshipLabel, type RelationshipStatus, type RelationshipVisibility } from "@/lib/relationship";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { blockCrush, joinCrush, leaveCrush, setCrushIntent } from "@/server/actions/crush";
import { saveRelationship } from "@/server/actions/relationship";

export type Intent = "namoro" | "amizade" | "tanto_faz";
export const INTENT_LABEL: Record<Intent, string> = { namoro: "Namoro", amizade: "Amizade", tanto_faz: "Tanto faz" };
const INTENT_HINT: Record<Intent, string> = {
  namoro: "Quero conhecer alguém",
  amizade: "Só amizade, sem clima",
  tanto_faz: "Deixa rolar",
};
const INTENT_ICON: Record<Intent, ReactNode> = {
  namoro: <Heart aria-hidden />,
  amizade: <Handshake aria-hidden />,
  tanto_faz: <Sparkles aria-hidden />,
};

export const spin = <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden />;

type Result = { ok?: boolean; message?: string };
export function notify(res: Result, fallback = "Pronto, está salvo.") {
  if (res.ok) toast.success(res.message ?? fallback);
  else toast.error(res.message ?? "Não foi possível concluir. Confira sua internet e tente de novo.");
}

/** Três opções grandes, com ícone e uma linha de explicação. */
function IntentPicker({ value, onChange, idPrefix }: { value: Intent; onChange: (v: Intent) => void; idPrefix: string }) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-foreground/90 mb-2 text-sm font-semibold">O que você procura</legend>
      <div className="grid grid-cols-3 gap-2">
        {(Object.keys(INTENT_LABEL) as Intent[]).map((k) => (
          <label
            key={k}
            className={cn(
              "squircle flex cursor-pointer flex-col items-center gap-1.5 rounded-2xl border px-2 py-3 text-center transition-[background-color,border-color,color] [&_svg]:size-5",
              "has-[:focus-visible]:ring-ring/40 has-[:focus-visible]:ring-[3px]",
              value === k ? "border-primary/50 bg-primary/8 text-primary" : "text-muted-foreground hover:bg-accent",
            )}
          >
            <input type="radio" name={`${idPrefix}-intent`} value={k} checked={value === k} onChange={() => onChange(k)} className="sr-only" />
            {INTENT_ICON[k]}
            <span className={cn("text-sm font-bold", value === k ? "text-primary" : "text-foreground")}>{INTENT_LABEL[k]}</span>
            <span className="text-xs leading-tight">{INTENT_HINT[k]}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

const RULES = [
  { icon: <Lock aria-hidden />, title: "Ninguém vê quem cutucou quem", text: "Nem a representação. Só quem também entrou vê você aqui." },
  { icon: <Heart aria-hidden />, title: "Match só se for dos dois lados", text: "Se não for recíproco, a pessoa nunca fica sabendo." },
  { icon: <ShieldCheck aria-hidden />, title: "Respeito acima de tudo", text: "10 cutucadas por dia, sem desfazer. Dá para bloquear e denunciar." },
];

/** Entrada: o que é, como funciona, o que você procura e o aceite. */
export function CrushJoin({ status, visibility }: { status: RelationshipStatus | ""; visibility: RelationshipVisibility }) {
  const [intent, setIntent] = useState<Intent>("tanto_faz");
  const [rel, setRel] = useState({ status, visibility });
  const [agreed, setAgreed] = useState(false);
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-col gap-5">
      <ul className="surface squircle flex flex-col divide-y rounded-3xl">
        {RULES.map((r) => (
          <li key={r.title} className="flex items-start gap-3.5 p-4">
            <span className="bg-brand-soft text-primary grid size-10 shrink-0 place-items-center rounded-full [&_svg]:size-5">{r.icon}</span>
            <div className="min-w-0">
              <p className="font-bold">{r.title}</p>
              <p className="text-muted-foreground text-sm text-pretty">{r.text}</p>
            </div>
          </li>
        ))}
      </ul>

      <div className="surface squircle flex flex-col gap-5 rounded-3xl p-5">
        <IntentPicker idPrefix="join" value={intent} onChange={setIntent} />
        <RelationshipPicker idPrefix="join-rel" status={rel.status} visibility={rel.visibility} onChange={(s, v) => setRel({ status: s, visibility: v })} />
        <label className="bg-muted/60 flex cursor-pointer items-start gap-3 rounded-2xl p-3.5 text-sm">
          <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="accent-primary mt-0.5 size-5 shrink-0" />
          <span className="text-pretty">Tenho 18 anos ou mais e vou respeitar os colegas. Sei que brincadeira de mau gosto tira a pessoa daqui.</span>
        </label>
        <Button
          variant="brand"
          size="lg"
          className="h-14 text-base"
          disabled={!agreed || pending}
          onClick={() =>
            start(async () => {
              const res = await joinCrush(intent);
              if (res.ok && rel.status) await saveRelationship(rel.status, rel.visibility);
              notify(res, "Pronto.");
            })
          }
        >
          {pending ? spin : <Heart aria-hidden />} Entrar no Crush secreto
        </Button>
      </div>
    </div>
  );
}

/** Desfazer match = bloquear (apaga as cutucadas dos dois lados). Confirmação em dois toques. */
export function UnmatchButton({ id, name }: { id: string; name: string }) {
  const [pending, start] = useTransition();
  const [confirm, setConfirm] = useState(false);
  if (confirm) {
    return (
      <div className="flex w-full flex-col gap-1.5">
        <Button
          size="sm"
          variant="destructive"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const res = await blockCrush(id);
              notify(res.ok ? { ok: true, message: "Match desfeito." } : res);
            })
          }
        >
          {pending ? spin : null} Desfazer
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setConfirm(false)}>
          Cancelar
        </Button>
      </div>
    );
  }
  return (
    <button
      type="button"
      aria-label={`Desfazer match com ${name}`}
      onClick={() => setConfirm(true)}
      className="text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:ring-ring/40 hit-slop absolute top-2 right-2 grid size-8 place-items-center rounded-full transition-colors outline-none focus-visible:ring-[3px] [&_svg]:size-4"
    >
      <X aria-hidden />
    </button>
  );
}

/** Preferências recolhidas: o que procura, estado civil e sair (apaga tudo). */
export function CrushSettings({
  intent,
  status,
  visibility,
  defaultOpen = false,
}: {
  intent: Intent;
  status: RelationshipStatus | "";
  visibility: RelationshipVisibility;
  defaultOpen?: boolean;
}) {
  const [value, setValue] = useState<Intent>(intent);
  const [rel, setRel] = useState({ status, visibility });
  const [pending, start] = useTransition();
  const [confirm, setConfirm] = useState(false);
  const run = (fn: () => Promise<Result>) => start(async () => notify(await fn()));
  const summary = [INTENT_LABEL[value], relationshipLabel(rel.status)].filter(Boolean).join(" · ");

  return (
    <details open={defaultOpen} className="surface squircle group rounded-3xl [&_summary::-webkit-details-marker]:hidden">
      <summary className="focus-visible:ring-ring/40 flex min-h-14 cursor-pointer list-none items-center gap-3 rounded-3xl px-5 py-3 outline-none focus-visible:ring-[3px]">
        <div className="min-w-0 flex-1">
          <p className="font-bold">Suas preferências</p>
          <p className="text-muted-foreground truncate text-sm">{summary}</p>
        </div>
        <ChevronDown className="text-muted-foreground size-5 shrink-0 transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden />
      </summary>
      <div className="flex flex-col gap-5 border-t px-5 pt-4 pb-5">
        <IntentPicker
          idPrefix="settings"
          value={value}
          onChange={(v) => {
            setValue(v);
            run(() => setCrushIntent(v));
          }}
        />
        <RelationshipPicker
          idPrefix="settings-rel"
          status={rel.status}
          visibility={rel.visibility}
          onChange={(s, v) => {
            setRel({ status: s, visibility: v });
            run(() => saveRelationship(s, v));
          }}
        />
        {confirm ? (
          <div className="bg-destructive/8 flex flex-col gap-3 rounded-2xl p-3.5 text-sm">
            <p className="text-pretty">Suas cutucadas e matches serão apagados na hora. Não dá para recuperar.</p>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="destructive" disabled={pending} onClick={() => run(leaveCrush)}>
                {pending ? spin : <LogOut aria-hidden />} Sair e apagar tudo
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setConfirm(false)}>
                Cancelar
              </Button>
            </div>
          </div>
        ) : (
          <Button size="sm" variant="ghost" className="text-destructive self-start" onClick={() => setConfirm(true)}>
            <LogOut aria-hidden /> Sair do Crush secreto
          </Button>
        )}
      </div>
    </details>
  );
}
