"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { toast } from "@/lib/toast";

/** Copia um texto e confirma com um toast curto. */
export function CopyButton({
  text,
  label = "Copiar",
  toastTitle = "Copiado",
  variant = "outline",
}: {
  text: string;
  label?: string;
  toastTitle?: string;
  variant?: "outline" | "ghost" | "secondary" | "default";
}) {
  const [done, setDone] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setDone(true);
      toast({ title: toastTitle, duration: 2000 });
      window.setTimeout(() => setDone(false), 1500);
    } catch {
      toast.error("Não deu para copiar. Selecione e copie à mão.");
    }
  }
  return (
    <Button type="button" size="sm" variant={variant} onClick={copy}>
      {done ? <Check aria-hidden /> : <Copy aria-hidden />} {label}
    </Button>
  );
}
