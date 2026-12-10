"use client";

import { useId, useState, useTransition } from "react";
import { CalendarPlus, Check, ChevronDown, Copy, ExternalLink, Loader2, RefreshCw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { regenerateCalendarToken } from "@/server/actions/calendar";

type Platform = "iphone" | "android";

/**
 * "Adicionar à agenda do celular": mostra o link pessoal (webcal://) do feed .ics,
 * instruções curtas para iPhone e Android e a opção de gerar um link novo
 * (o antigo para de funcionar). Painel inline, sem modal.
 */
export function SubscribePanel({ feedUrl, token }: { feedUrl: string; token: string }) {
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState(token);
  const [platform, setPlatform] = useState<Platform>("iphone");
  const [confirming, setConfirming] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const panelId = useId();

  const httpsUrl = `${feedUrl}?token=${current}`;
  const webcalUrl = httpsUrl.replace(/^https?:\/\//, "webcal://");

  async function copy(text: string, which: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(which);
      toast({ title: "Link copiado", duration: 2000 });
      window.setTimeout(() => setCopied(null), 1600);
    } catch {
      toast.error("Não deu para copiar. Toque e segure no link para copiar à mão.");
    }
  }

  function regenerate() {
    startTransition(async () => {
      const res = await regenerateCalendarToken();
      if (res.ok && res.token) {
        setCurrent(res.token);
        setConfirming(false);
        toast.success("Link novo gerado", {
          description: "O antigo parou de funcionar. Adicione o novo no celular.",
        });
      } else {
        toast.error(res.message ?? "Não foi possível gerar um novo link.");
      }
    });
  }

  return (
    <div className="surface squircle overflow-hidden rounded-2xl">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
        className="hover:bg-accent/70 focus-visible:bg-accent flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left transition-colors outline-none"
      >
        <span className="bg-primary/10 text-primary grid size-11 shrink-0 place-items-center rounded-xl">
          <CalendarPlus className="size-5" strokeWidth={1.9} aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[0.95rem] leading-snug font-semibold">Adicionar à agenda do celular</span>
          <span className="text-muted-foreground block text-[0.8rem] leading-snug">
            Provas e entregas no seu calendário, sempre atualizadas
          </span>
        </span>
        <ChevronDown
          className={cn("text-muted-foreground/70 size-5 shrink-0 transition-transform duration-200", open && "rotate-180")}
          aria-hidden
        />
      </button>

      {open ? (
        <div
          id={panelId}
          className="animate-in fade-in flex flex-col gap-4 border-t px-4 pt-4 pb-4 duration-200 motion-reduce:animate-none"
        >
          <div className="bg-muted grid grid-cols-2 gap-1 rounded-xl p-1" role="group" aria-label="Seu celular">
            {(
              [
                { id: "iphone", label: "iPhone" },
                { id: "android", label: "Android" },
              ] as const
            ).map((p) => (
              <button
                key={p.id}
                type="button"
                aria-pressed={platform === p.id}
                onClick={() => setPlatform(p.id)}
                className={cn(
                  "h-10 rounded-lg text-sm font-semibold transition-[background-color,color,box-shadow] outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40",
                  platform === p.id ? "bg-card text-foreground shadow-card" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {p.label}
              </button>
            ))}
          </div>

          {platform === "iphone" ? (
            <div className="flex flex-col gap-3">
              <Steps
                items={[
                  "Toque em “Abrir no Calendário”.",
                  "Confirme em “Assinar” e depois em “Adicionar”.",
                  "Pronto: mudanças da turma chegam sozinhas.",
                ]}
              />
              <Button asChild>
                <a href={webcalUrl}>
                  <ExternalLink aria-hidden /> Abrir no Calendário
                </a>
              </Button>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              <Steps
                items={[
                  "Copie o link abaixo.",
                  "No navegador, abra calendar.google.com, toque em “+” ao lado de “Outras agendas” e escolha “Do URL”.",
                  "Cole o link e toque em “Adicionar agenda”. O app Google Agenda sincroniza em algumas horas.",
                ]}
              />
              <Button type="button" onClick={() => copy(httpsUrl, "android")}>
                {copied === "android" ? <Check aria-hidden /> : <Copy aria-hidden />} Copiar link para o Google Agenda
              </Button>
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${panelId}-url`} className="text-sm font-semibold">
              Seu link pessoal
            </label>
            <div className="flex gap-2">
              <Input
                id={`${panelId}-url`}
                readOnly
                value={webcalUrl}
                onFocus={(e) => e.currentTarget.select()}
                className="font-mono text-xs md:text-xs"
              />
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="shrink-0 rounded-xl"
                onClick={() => copy(webcalUrl, "webcal")}
                aria-label="Copiar link"
              >
                {copied === "webcal" ? <Check aria-hidden /> : <Copy aria-hidden />}
              </Button>
            </div>
            <p className="text-muted-foreground text-xs text-pretty">
              Este link é só seu e não precisa de senha. Se ele vazar, gere um novo.
            </p>
          </div>

          {confirming ? (
            <div role="alert" className="bg-warning/12 flex flex-col gap-3 rounded-xl p-3.5">
              <p className="text-sm text-pretty">
                O link atual vai parar de funcionar em todos os celulares onde já foi adicionado. Você vai precisar
                adicionar o novo.
              </p>
              <div className="flex gap-2">
                <Button type="button" variant="destructive" size="sm" onClick={regenerate} disabled={pending}>
                  {pending ? <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden /> : null}
                  Gerar novo link
                </Button>
                <Button type="button" variant="ghost" size="sm" onClick={() => setConfirming(false)} disabled={pending}>
                  Voltar
                </Button>
              </div>
            </div>
          ) : (
            <Button type="button" variant="ghost" size="sm" className="self-start" onClick={() => setConfirming(true)}>
              <RefreshCw aria-hidden /> Gerar novo link
            </Button>
          )}
        </div>
      ) : null}
    </div>
  );
}

function Steps({ items }: { items: string[] }) {
  return (
    <ol className="flex flex-col gap-2">
      {items.map((text, i) => (
        <li key={i} className="flex gap-3 text-sm text-pretty">
          <span
            data-numeric
            className="bg-secondary text-secondary-foreground grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold"
          >
            {i + 1}
          </span>
          <span className="pt-0.5">{text}</span>
        </li>
      ))}
    </ol>
  );
}
