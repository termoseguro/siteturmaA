"use client";

import { useId, useState } from "react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { formatARS, formatBRL, formatPYG, formatUSD } from "@/lib/fronteira/format";

type Currency = "BRL" | "PYG" | "USD" | "ARS";

const LABEL: Record<Currency, string> = {
  BRL: "Real (R$)",
  PYG: "Guarani (₲)",
  USD: "Dólar (US$)",
  ARS: "Peso argentino",
};

const FORMAT: Record<Currency, (n: number) => string> = {
  BRL: formatBRL,
  PYG: formatPYG,
  USD: formatUSD,
  ARS: formatARS,
};

/** "1.500,50" ou "1500.5" → número. */
function parseAmount(s: string) {
  const t = s.trim().replace(/\s/g, "");
  if (!t) return NaN;
  const normalized = t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t;
  return Number(normalized);
}

/**
 * Conversor rápido com o dólar da fronteira como ponte entre as moedas.
 * `perUsd` = quanto vale 1 dólar em cada moeda. É referência, não oferta de casa de câmbio.
 */
export function Conversor({ perUsd }: { perUsd: Partial<Record<Currency, number>> & { BRL: number; PYG: number } }) {
  const id = useId();
  const [amount, setAmount] = useState("100");
  const [from, setFrom] = useState<Currency>("BRL");
  const currencies = (Object.keys(LABEL) as Currency[]).filter((c) => c === "USD" || perUsd[c]);
  const rate = (c: Currency) => (c === "USD" ? 1 : perUsd[c]!);
  const value = parseAmount(amount);
  const inUsd = value / rate(from);

  return (
    <div className="surface squircle flex flex-col gap-4 rounded-3xl p-4">
      <div className="grid grid-cols-[1fr_auto] items-end gap-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${id}-valor`}>Valor</Label>
          <Input
            id={`${id}-valor`}
            inputMode="decimal"
            autoComplete="off"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            data-numeric
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${id}-moeda`}>Moeda</Label>
          <NativeSelect id={`${id}-moeda`} value={from} onChange={(e) => setFrom(e.target.value as Currency)}>
            {currencies.map((c) => (
              <option key={c} value={c}>
                {LABEL[c]}
              </option>
            ))}
          </NativeSelect>
        </div>
      </div>
      <ul className="flex flex-col divide-y" aria-live="polite">
        {currencies
          .filter((c) => c !== from)
          .map((c) => (
            <li key={c} className="flex items-baseline justify-between gap-3 py-2.5">
              <span className="text-muted-foreground text-sm">{LABEL[c]}</span>
              <span data-numeric className="text-lg font-bold tracking-[-0.01em]">
                {Number.isFinite(inUsd) ? FORMAT[c](inUsd * rate(c)) : "—"}
              </span>
            </li>
          ))}
      </ul>
    </div>
  );
}
