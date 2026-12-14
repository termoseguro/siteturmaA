"use client";

import { useId, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";

import { Flag } from "@/components/fronteira/flag";
import { evaluate, hasOperation } from "@/lib/fronteira/calc";
import type { FeePreset } from "@/lib/fronteira/fees";
import { formatARS, formatBRL, formatPYG, formatUSD } from "@/lib/fronteira/format";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

type Currency = "BRL" | "PYG" | "USD" | "ARS";

const LABEL: Record<Currency, string> = {
  BRL: "Real",
  PYG: "Guarani",
  USD: "Dólar",
  ARS: "Peso argentino",
};

const SHORT: Record<Currency, string> = { BRL: "R$", PYG: "₲", USD: "US$", ARS: "ARS" };

const FORMAT: Record<Currency, (n: number) => string> = {
  BRL: formatBRL,
  PYG: formatPYG,
  USD: formatUSD,
  ARS: formatARS,
};

/** Teclado da calculadora: funciona igual no celular (sem abrir o teclado do sistema) e no computador. */
type Key = { label: string; aria?: string; kind: "digit" | "op" | "fn"; insert?: string; action?: "clear" | "back" | "equals"; wide?: boolean };
const KEYS: Key[] = [
  { label: "C", aria: "Limpar", kind: "fn", action: "clear" },
  { label: "⌫", aria: "Apagar o último", kind: "fn", action: "back" },
  { label: "÷", aria: "dividido por", kind: "op", insert: " ÷ " },
  { label: "×", aria: "vezes", kind: "op", insert: " × " },
  { label: "7", kind: "digit" },
  { label: "8", kind: "digit" },
  { label: "9", kind: "digit" },
  { label: "−", aria: "menos", kind: "op", insert: " - " },
  { label: "4", kind: "digit" },
  { label: "5", kind: "digit" },
  { label: "6", kind: "digit" },
  { label: "+", aria: "mais", kind: "op", insert: " + " },
  { label: "1", kind: "digit" },
  { label: "2", kind: "digit" },
  { label: "3", kind: "digit" },
  { label: "000", aria: "três zeros", kind: "digit" },
  { label: "0", kind: "digit", wide: true },
  { label: ",", aria: "vírgula", kind: "digit" },
  { label: "=", aria: "igual", kind: "fn", action: "equals" },
];

const plain = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });

/**
 * Calculadora + conversor. O valor aceita contas ("2.290.000 × 6"), os botões de
 * valores da faculdade preenchem o campo, e cada resultado tem botão de copiar.
 * `perUsd` = quanto vale 1 dólar em cada moeda (dólar da fronteira). Referência, não oferta.
 */
export function Conversor({
  perUsd,
  presets = [],
  brlPerPygOverride,
}: {
  perUsd: Partial<Record<Currency, number>> & { BRL: number; PYG: number };
  presets?: FeePreset[];
  /** Guaranis por R$ 1 de uma casa de câmbio (Brás), quando houver: vale para real ⇄ guarani. */
  brlPerPygOverride?: number | null;
}) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [expr, setExpr] = useState("100");
  const [from, setFrom] = useState<Currency>("BRL");
  const [copied, setCopied] = useState<string | null>(null);
  const [activePreset, setActivePreset] = useState<string | null>(null);
  /** O valor na tela é um resultado: o próximo número digitado começa uma conta nova. */
  const [fresh, setFresh] = useState(false);

  const currencies = (Object.keys(LABEL) as Currency[]).filter((c) => c === "USD" || perUsd[c]);
  const rate = (c: Currency) => (c === "USD" ? 1 : perUsd[c]!);

  /** Converte usando a casa de câmbio para real ⇄ guarani (é o que o aluno paga), e o dólar da fronteira no resto. */
  function convert(value: number, a: Currency, b: Currency) {
    if (a === b) return value;
    if (brlPerPygOverride && a === "BRL" && b === "PYG") return value * brlPerPygOverride;
    if (brlPerPygOverride && a === "PYG" && b === "BRL") return value / brlPerPygOverride;
    return (value / rate(a)) * rate(b);
  }

  const value = evaluate(expr);
  const showTotal = hasOperation(expr) && Number.isFinite(value);

  function insert(text: string) {
    const el = inputRef.current;
    const focused = typeof document !== "undefined" && document.activeElement === el;
    const start = focused ? (el?.selectionStart ?? expr.length) : expr.length;
    const end = focused ? (el?.selectionEnd ?? expr.length) : expr.length;
    // Depois de "=" (ou de um valor da faculdade), um número novo começa outra conta.
    const base = fresh && !text.startsWith(" ") ? "" : expr;
    const next = fresh && !text.startsWith(" ") ? text : base.slice(0, start) + text + base.slice(end);
    setExpr(next);
    setFresh(false);
    setActivePreset(null);
    if (focused) {
      const caret = fresh && !text.startsWith(" ") ? next.length : start + text.length;
      requestAnimationFrame(() => el?.setSelectionRange(caret, caret));
    }
  }

  function press(k: Key) {
    if (k.action === "clear") {
      setExpr("");
      setFresh(false);
      setActivePreset(null);
    } else if (k.action === "back") {
      // "13.740.000" ⌫ → "1374000" (sem os pontos, senão o número fica inválido).
      setExpr((s) => (/^[\d.]+(,\d*)?$/.test(s) ? s.replace(/\./g, "") : s).replace(/\s*\S\s*$/, ""));
      setFresh(false);
      setActivePreset(null);
    } else if (k.action === "equals") {
      if (Number.isFinite(value)) {
        setExpr(plain.format(value));
        setFresh(true);
      }
    } else {
      insert(k.insert ?? k.label);
    }
  }

  function pickPreset(p: FeePreset) {
    setExpr(plain.format(p.amount));
    setFrom(p.currency);
    setActivePreset(p.id);
    setFresh(true);
  }

  async function copy(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      setTimeout(() => setCopied((k) => (k === key ? null : k)), 1500);
    } catch {
      toast.error("Não deu para copiar. Segure o valor para copiar manualmente.");
    }
  }

  return (
    <div className="surface squircle flex flex-col gap-4 rounded-3xl p-4">
      {presets.length > 0 ? (
        <div className="flex flex-col gap-2">
          <p className="text-muted-foreground text-xs font-semibold">Valores da faculdade</p>
          <ul className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]" aria-label="Valores da faculdade">
            {presets.map((p) => (
              <li key={p.id} className="shrink-0">
                <button
                  type="button"
                  onClick={() => pickPreset(p)}
                  aria-pressed={activePreset === p.id}
                  title={p.note ?? undefined}
                  className={cn(
                    "pressable focus-visible:ring-ring/40 flex min-h-11 flex-col items-start rounded-2xl border px-3 py-1.5 text-left transition-colors outline-none focus-visible:ring-[3px]",
                    activePreset === p.id ? "border-primary bg-primary text-primary-foreground [&_span]:text-primary-foreground" : "border-transparent bg-secondary text-secondary-foreground hover:bg-secondary/80",
                  )}
                >
                  <span className="text-sm font-semibold whitespace-nowrap">{p.label}</span>
                  <span data-numeric className="text-muted-foreground text-xs whitespace-nowrap">
                    {FORMAT[p.currency](p.amount)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="flex flex-col gap-2">
        <div role="radiogroup" aria-label="Moeda do valor" className="flex flex-wrap gap-1.5">
          {currencies.map((c) => (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={from === c}
              onClick={() => setFrom(c)}
              className={cn(
                "pressable focus-visible:ring-ring/40 inline-flex h-10 items-center gap-1.5 rounded-full border pr-3.5 pl-1.5 text-sm font-semibold transition-colors outline-none focus-visible:ring-[3px]",
                from === c ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-accent",
              )}
            >
              <Flag code={c} className="size-7" />
              {SHORT[c]}
            </button>
          ))}
        </div>
        <label htmlFor={`${id}-valor`} className="sr-only">
          Valor em {LABEL[from]} (aceita contas)
        </label>
        <div className="squircle border-input bg-card focus-within:border-ring focus-within:ring-ring/20 flex items-baseline gap-2 rounded-2xl border px-4 py-2 focus-within:ring-[3px]">
          <span className="text-muted-foreground text-xl font-bold">{SHORT[from]}</span>
          <input
            ref={inputRef}
            id={`${id}-valor`}
            inputMode="none"
            autoComplete="off"
            spellCheck={false}
            value={expr}
            onChange={(e) => {
              setExpr(e.target.value);
              setFresh(false);
              setActivePreset(null);
            }}
            aria-describedby={`${id}-total`}
            data-numeric
            placeholder="0"
            className="h-12 w-full min-w-0 bg-transparent text-[1.75rem] font-extrabold tracking-[-0.02em] outline-none"
          />
        </div>
      </div>

      <p id={`${id}-total`} aria-live="polite" className="text-muted-foreground px-1 text-sm empty:hidden">
        {showTotal ? (
          <>
            = <span data-numeric className="text-foreground font-bold">{FORMAT[from](value)}</span>
          </>
        ) : expr.trim() && !Number.isFinite(value) ? (
          "Conta incompleta"
        ) : null}
      </p>

      <ul className="flex flex-col divide-y" aria-live="polite" aria-label="Valor convertido">
        {currencies
          .filter((c) => c !== from)
          .map((c) => {
            const converted = Number.isFinite(value) ? convert(value, from, c) : NaN;
            const text = Number.isFinite(converted) ? FORMAT[c](converted) : "—";
            return (
              <li key={c} className="flex items-center justify-between gap-3 py-2">
                <span className="flex items-center gap-2.5">
                  <Flag code={c} className="size-7" />
                  <span className="text-muted-foreground text-sm font-medium">{LABEL[c]}</span>
                </span>
                <span className="flex items-center gap-1">
                  <span data-numeric className="text-xl font-extrabold tracking-[-0.02em]">
                    {text}
                  </span>
                  <button
                    type="button"
                    disabled={!Number.isFinite(converted)}
                    onClick={() => copy(c, text)}
                    className="text-muted-foreground hover:text-foreground hover:bg-accent focus-visible:ring-ring/40 grid size-11 place-items-center rounded-full transition-colors outline-none focus-visible:ring-[3px] disabled:opacity-40"
                    aria-label={`Copiar ${text}`}
                  >
                    {copied === c ? <Check className="text-success size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
                  </button>
                </span>
              </li>
            );
          })}
      </ul>
      <div className="grid grid-cols-4 gap-1.5" role="group" aria-label="Teclado da calculadora">
        {KEYS.map((k) => (
          <button
            key={k.label}
            type="button"
            onClick={() => press(k)}
            aria-label={k.aria}
            className={cn(
              "pressable focus-visible:ring-ring/40 h-12 rounded-2xl text-xl font-bold outline-none select-none focus-visible:ring-[3px]",
              k.wide && "col-span-2",
              k.kind === "digit" && "bg-card hover:bg-accent border",
              k.kind === "op" && "bg-primary/12 text-primary hover:bg-primary/20",
              k.kind === "fn" && k.action !== "equals" && "bg-muted hover:bg-accent text-base",
              k.action === "equals" && "bg-primary text-primary-foreground hover:bg-primary/90",
            )}
          >
            {k.label}
          </button>
        ))}
      </div>

      {brlPerPygOverride ? (
        <p className="text-muted-foreground px-1 text-xs text-pretty">
          Real ⇄ guarani usa a cotação da Brás Câmbio ({formatPYG(brlPerPygOverride)} por R$ 1). O resto usa o dólar da
          fronteira.
        </p>
      ) : null}
    </div>
  );
}
