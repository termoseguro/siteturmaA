"use client";

import { startTransition, useEffect, useState, useTransition, type FormEvent } from "react";
import { Ban, Flag, Hand, Heart, Loader2, LogOut, MoreHorizontal, X } from "lucide-react";

import { useIdempotentAction } from "@/components/admin/use-idempotent-action";
import { Field } from "@/components/forms/field";
import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { blockCrush, joinCrush, leaveCrush, poke, reportCrush, setCrushIntent } from "@/server/actions/crush";

export type Intent = "namoro" | "amizade" | "tanto_faz";
export const INTENT_LABEL: Record<Intent, string> = { namoro: "Namoro", amizade: "Amizade", tanto_faz: "Tanto faz" };

const spin = <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden />;

function IntentPicker({ value, onChange, name = "intent" }: { value: Intent; onChange: (v: Intent) => void; name?: string }) {
  return (
    <div role="radiogroup" aria-label="O que você procura" className="bg-muted grid grid-cols-3 gap-1 rounded-xl p-1">
      {(Object.keys(INTENT_LABEL) as Intent[]).map((k) => (
        <button
          key={k}
          type="button"
          role="radio"
          name={name}
          aria-checked={value === k}
          onClick={() => onChange(k)}
          className={cn(
            "rounded-lg py-2 text-sm transition-colors",
            value === k ? "bg-card shadow-card font-semibold" : "text-muted-foreground font-medium",
          )}
        >
          {INTENT_LABEL[k]}
        </button>
      ))}
    </div>
  );
}

/** Entrada: regras claras + aceite. */
export function CrushJoin() {
  const [intent, setIntent] = useState<Intent>("tanto_faz");
  const [agreed, setAgreed] = useState(false);
  const [pending, start] = useTransition();
  return (
    <div className="surface squircle flex flex-col gap-4 rounded-3xl p-5">
      <h2 className="text-lg font-bold tracking-[-0.02em]">Como funciona</h2>
      <ul className="text-foreground/90 flex list-disc flex-col gap-1.5 pl-5 text-sm text-pretty">
        <li>Só quem entrar aparece aqui, e só para quem também entrou. Quem não entrou não sabe quem está.</li>
        <li>A cutucada é secreta. Ninguém vê quem cutucou quem, nem a representação.</li>
        <li>Se duas pessoas se cutucarem, vira match e as duas ficam sabendo.</li>
        <li>Até 10 cutucadas por dia, sem desfazer. Pense antes de cutucar.</li>
        <li>Dá para bloquear ou denunciar qualquer pessoa. Brincadeira de mau gosto tira a pessoa daqui.</li>
        <li>Saiu? Tudo é apagado na hora.</li>
      </ul>
      <Field id="intent" label="O que você procura">
        <IntentPicker value={intent} onChange={setIntent} />
      </Field>
      <label className="flex items-start gap-2.5 text-sm">
        <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="accent-primary mt-0.5 size-4" />
        <span>Tenho 18 anos ou mais e vou respeitar os colegas.</span>
      </label>
      <Button
        variant="brand"
        size="lg"
        disabled={!agreed || pending}
        onClick={() =>
          start(async () => {
            const res = await joinCrush(intent);
            if (res.ok) toast.success(res.message ?? "Pronto.");
            else toast.error(res.message ?? "Não foi possível concluir. Confira sua internet e tente de novo.");
          })
        }
      >
        {pending ? spin : <Heart aria-hidden />} Entrar no crush secreto
      </Button>
    </div>
  );
}

function ReportForm({ personId, name, onDone }: { personId: string; name: string; onDone: () => void }) {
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
    <form onSubmit={onSubmit} className="flex flex-col gap-3 pt-2">
      <input type="hidden" name="reported_id" value={personId} />
      <Field id={`reason-${personId}`} label={`Denunciar ${name.split(" ")[0]}`} error={err.reason} hint="Vai só para a representação. A pessoa fica bloqueada para você.">
        <Textarea id={`reason-${personId}`} name="reason" rows={3} maxLength={500} required />
      </Field>
      <FormMessage state={state.ok ? {} : state} />
      <div className="flex gap-2">
        <SubmitButton pending={pending} pendingText="Enviando…" variant="destructive" size="sm">
          Enviar denúncia
        </SubmitButton>
        <Button type="button" size="sm" variant="ghost" onClick={onDone}>
          Voltar
        </Button>
      </div>
    </form>
  );
}

/** Card de uma pessoa: cutucar, bloquear, denunciar. */
export function CrushPerson({
  id,
  name,
  avatarUrl,
  intent,
  poked,
}: {
  id: string;
  name: string;
  avatarUrl: string | null;
  intent: Intent;
  poked: boolean;
}) {
  const [pending, start] = useTransition();
  const [menu, setMenu] = useState<null | "menu" | "report" | "block">(null);

  function run(fn: () => Promise<{ ok?: boolean; message?: string; match?: boolean }>) {
    start(async () => {
      const res = await fn();
      if (res.ok) toast.success(res.match ? "💘 " + (res.message ?? "Match!") : (res.message ?? "Pronto, está salvo."));
      else toast.error(res.message ?? "Não foi possível concluir. Confira sua internet e tente de novo.");
    });
  }

  return (
    <li className="bg-card shadow-card squircle flex flex-col rounded-3xl border p-3">
      <div className="flex items-center gap-3">
        <Avatar name={name} src={avatarUrl} size="lg" decorative />
        <div className="min-w-0 flex-1">
          <p className="truncate font-bold">{name}</p>
          <Badge variant="muted">{INTENT_LABEL[intent]}</Badge>
        </div>
        {poked ? (
          <span className="text-muted-foreground inline-flex items-center gap-1 text-xs font-semibold">
            <Hand className="size-4" aria-hidden /> Cutucado
          </span>
        ) : (
          <Button size="sm" variant="default" disabled={pending} onClick={() => run(() => poke(id))} aria-label={`Cutucar ${name}`}>
            {pending ? spin : <Hand aria-hidden />} Cutucar
          </Button>
        )}
        <Button size="icon" variant="ghost" aria-label={`Mais opções sobre ${name}`} aria-expanded={menu !== null} onClick={() => setMenu(menu ? null : "menu")}>
          {menu ? <X aria-hidden /> : <MoreHorizontal aria-hidden />}
        </Button>
      </div>
      {menu === "menu" ? (
        <div className="flex flex-wrap gap-2 pt-3">
          <Button size="sm" variant="outline" onClick={() => setMenu("block")}>
            <Ban aria-hidden /> Bloquear
          </Button>
          <Button size="sm" variant="ghost" className="text-destructive" onClick={() => setMenu("report")}>
            <Flag aria-hidden /> Denunciar
          </Button>
        </div>
      ) : null}
      {menu === "block" ? (
        <div className="flex flex-wrap items-center gap-2 pt-3 text-sm">
          <span className="text-muted-foreground flex-1">Vocês deixam de se ver aqui e as cutucadas somem.</span>
          <Button size="sm" variant="destructive" disabled={pending} onClick={() => run(() => blockCrush(id))}>
            {pending ? spin : <Ban aria-hidden />} Bloquear
          </Button>
        </div>
      ) : null}
      {menu === "report" ? <ReportForm personId={id} name={name} onDone={() => setMenu(null)} /> : null}
    </li>
  );
}

/** Desfazer match = bloquear (apaga as cutucadas dos dois lados). */
export function UnmatchButton({ id, name }: { id: string; name: string }) {
  const [pending, start] = useTransition();
  const [confirm, setConfirm] = useState(false);
  return confirm ? (
    <Button
      size="sm"
      variant="destructive"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const res = await blockCrush(id);
          if (res.ok) toast.success("Match desfeito.");
          else toast.error(res.message ?? "Não foi possível concluir. Confira sua internet e tente de novo.");
        })
      }
    >
      {pending ? spin : null} Desfazer e bloquear
    </Button>
  ) : (
    <Button size="icon" variant="ghost" aria-label={`Desfazer match com ${name}`} onClick={() => setConfirm(true)}>
      <X aria-hidden />
    </Button>
  );
}

/** Preferências: mudar o que procura e sair (apaga tudo). */
export function CrushSettings({ intent }: { intent: Intent }) {
  const [value, setValue] = useState<Intent>(intent);
  const [pending, start] = useTransition();
  const [confirm, setConfirm] = useState(false);
  function run(fn: () => Promise<{ ok?: boolean; message?: string }>) {
    start(async () => {
      const res = await fn();
      if (res.ok) toast.success(res.message ?? "Pronto, está salvo.");
      else toast.error(res.message ?? "Não foi possível concluir. Confira sua internet e tente de novo.");
    });
  }
  return (
    <div className="flex flex-col gap-3">
      <IntentPicker
        value={value}
        onChange={(v) => {
          setValue(v);
          run(() => setCrushIntent(v));
        }}
      />
      {confirm ? (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-muted-foreground flex-1">Suas cutucadas e matches serão apagados.</span>
          <Button size="sm" variant="destructive" disabled={pending} onClick={() => run(leaveCrush)}>
            {pending ? spin : <LogOut aria-hidden />} Sair e apagar tudo
          </Button>
        </div>
      ) : (
        <Button size="sm" variant="ghost" className="text-destructive self-start" onClick={() => setConfirm(true)}>
          <LogOut aria-hidden /> Sair do crush secreto
        </Button>
      )}
    </div>
  );
}
