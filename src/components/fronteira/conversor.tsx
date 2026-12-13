"use client";

import { useId, useRef, useState } from "react";
import { Check, Copy, Delete } from "lucide-react";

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

/** Teclas de conta (o teclado numérico do celular não tem + − × ÷). */
const KEYS = [
  { label: "+", insert: " + " },
  { label: "−", insert: " - " },
  { label: "×", insert: " × " },
  { label: "÷", insert: " ÷ " },
  { label: "(", insert: "(" },
  { label: ")", insert: ")" },
] as const;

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
    const start = el?.selectionStart ?? expr.length;
    const end = el?.selectionEnd ?? expr.length;
    const next = expr.slice(0, start) + text + expr.slice(end);
    setExpr(next);
    setActivePreset(null);
    requestAnimationFrame(() => {
      el?.focus();
      const caret = start + text.length;
      el?.setSelectionRange(caret, caret);
    });
  }

  function pickPreset(p: FeePreset) {
    setExpr(plain.format(p.amount));
    setFrom(p.currency);
    setActivePreset(p.id);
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
            inputMode="decimal"
            autoComplete="off"
            spellCheck={false}
            value={expr}
            onChange={(e) => {
              setExpr(e.target.value);
              setActivePreset(null);
            }}
            aria-describedby={`${id}-total`}
            data-numeric
            placeholder="0"
            className="h-12 w-full min-w-0 bg-transparent text-[1.75rem] font-extrabold tracking-[-0.02em] outline-none"
          />
        </div>
      </div>

      <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-8" role="group" aria-label="Teclas da calculadora">
        {KEYS.map((k) => (
          <button
            key={k.label}
            type="button"
            onClick={() => insert(k.insert)}
            className="bg-muted hover:bg-accent pressable focus-visible:ring-ring/40 h-11 rounded-xl text-lg font-bold outline-none focus-visible:ring-[3px]"
            aria-label={k.label === "−" ? "menos" : k.label === "×" ? "vezes" : k.label === "÷" ? "dividido por" : k.label === "+" ? "mais" : k.label === "(" ? "abre parêntese" : "fecha parêntese"}
          >
            {k.label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => {
            setExpr((s) => s.replace(/\s*\S\s*$/, ""));
            setActivePreset(null);
          }}
          className="bg-muted hover:bg-accent pressable focus-visible:ring-ring/40 grid h-11 place-items-center rounded-xl outline-none focus-visible:ring-[3px]"
          aria-label="Apagar o último caractere"
        >
          <Delete className="size-5" aria-hidden />
        </button>
        <button
          type="button"
          onClick={() => {
            setExpr("");
            setActivePreset(null);
            inputRef.current?.focus();
          }}
          className="bg-muted hover:bg-accent pressable focus-visible:ring-ring/40 h-11 rounded-xl text-sm font-bold outline-none focus-visible:ring-[3px]"
          aria-label="Limpar"
        >
          C
        </button>
      </div>

      <p id={`${id}-total`} aria-live="polite" className="text-muted-foreground min-h-5 px-1 text-sm">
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
      {brlPerPygOverride ? (
        <p className="text-muted-foreground px-1 text-xs text-pretty">
          Real ⇄ guarani usa a cotação da Brás Câmbio ({formatPYG(brlPerPygOverride)} por R$ 1). O resto usa o dólar da
          fronteira.
        </p>
      ) : null}
    </div>
  );
}
