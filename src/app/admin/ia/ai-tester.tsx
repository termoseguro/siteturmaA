"use client";

import { useState, useTransition } from "react";
import { Loader2, Send } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { testAssistant, type TestResult } from "@/server/actions/ia";

const MODE_LABEL: Record<NonNullable<TestResult["mode"]>, { label: string; variant: "success" | "muted" | "warning" | "danger" }> = {
  fast: { label: "Atalho, sem IA", variant: "success" },
  ai: { label: "IA, conferida com o portal", variant: "success" },
  chat: { label: "Conversa", variant: "muted" },
  ai_fallback: { label: "Dados do portal (a IA foi barrada ou não redigiu)", variant: "warning" },
  out_of_scope: { label: "Fora do papel dela", variant: "muted" },
  unknown: { label: "Não sabe", variant: "muted" },
  menu: { label: "Sem IA: mostraria o menu", variant: "danger" },
};

const EXAMPLES = ["quando é a próxima prova?", "que aula tenho amanhã?", "quanto tá o dólar?", "o que é o ciclo de Krebs?"];

export function AiTester() {
  const [question, setQuestion] = useState("");
  const [result, setResult] = useState<TestResult | null>(null);
  const [pending, start] = useTransition();

  function ask(q: string) {
    const text = q.trim();
    if (!text) return;
    setQuestion(text);
    start(async () => setResult(await testAssistant(text)));
  }

  const mode = result?.mode ? MODE_LABEL[result.mode] : null;

  return (
    <div className="surface squircle flex flex-col gap-4 rounded-2xl p-4">
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          ask(question);
        }}
      >
        <label htmlFor="ai-question" className="sr-only">
          Pergunta
        </label>
        <Textarea
          id="ai-question"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          maxLength={800}
          placeholder="Ex.: quando é a prova de anatomia?"
          className="min-h-20"
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              ask(question);
            }
          }}
        />
        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit" disabled={pending || question.trim().length < 2}>
            {pending ? <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden /> : <Send aria-hidden />}
            {pending ? "Perguntando…" : "Perguntar"}
          </Button>
          {EXAMPLES.map((ex) => (
            <Button key={ex} type="button" size="sm" variant="ghost" disabled={pending} onClick={() => ask(ex)}>
              {ex}
            </Button>
          ))}
        </div>
      </form>

      {result ? (
        <div className="flex flex-col gap-2 border-t pt-4" aria-live="polite">
          {result.ok ? (
            <>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                {mode ? <Badge variant={mode.variant}>{mode.label}</Badge> : null}
                {result.provider ? <span className="text-muted-foreground">{result.provider}</span> : null}
                {typeof result.ms === "number" ? (
                  <span className="text-muted-foreground" data-numeric>
                    {(result.ms / 1000).toFixed(1).replace(".", ",")} s
                  </span>
                ) : null}
                {result.tools?.length ? <span className="text-muted-foreground">consultou: {result.tools.join(", ")}</span> : null}
              </div>
              <p className="bg-muted/60 rounded-xl px-3.5 py-2.5 text-sm whitespace-pre-wrap">{result.text}</p>
              {result.rejected?.length ? (
                <p className="text-muted-foreground text-xs text-pretty">
                  O verificador barrou a resposta da IA porque ela citou algo que não está no portal ({result.rejected.join(", ")}).
                  Foi enviado o dado do portal no lugar.
                </p>
              ) : null}
            </>
          ) : (
            <p className="text-destructive text-sm">{result.message}</p>
          )}
        </div>
      ) : null}
    </div>
  );
}
