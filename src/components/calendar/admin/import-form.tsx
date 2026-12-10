"use client";

import { startTransition, useDeferredValue, useEffect, useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { CircleAlert, Copy } from "lucide-react";

import { useIdempotentAction } from "@/components/admin/use-idempotent-action";
import { KindIcon } from "@/components/calendar/kind-icon";
import { Field } from "@/components/forms/field";
import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { Badge } from "@/components/ui/badge";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { shortDate, WEEKDAYS_SHORT, weekdayOf } from "@/lib/calendar/dates";
import { duplicateKey, IMPORT_MAX_LINES, parseImport } from "@/lib/calendar/import";
import { EVENT_KIND_LABEL, EVENT_KIND_TONE } from "@/lib/calendar/kinds";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { importEvents } from "@/server/actions/calendar";

const EXAMPLE = `10/03/2027; prova; Anatomia I — P1
15/03/2027 14:00; entrega; Relatório de Bioquímica; Moodle
21/04/2027; feriado; Tiradentes
05/05/2027 08:00-10:00; aula extra; Revisão de Fisiologia; Sala 204`;

/**
 * Importação rápida: cola linhas "dd/mm/aaaa; tipo; título" e vê a prévia antes de salvar.
 * O mesmo parser roda aqui e no servidor.
 */
export function ImportForm({
  semesterId,
  semesterStart,
  semesterEnd,
  groups,
  existingKeys,
  backHref,
}: {
  semesterId: string;
  semesterStart: string;
  semesterEnd: string;
  groups: { id: string; name: string }[];
  existingKeys: string[];
  backHref: string;
}) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const deferred = useDeferredValue(text);
  const [state, action, pending] = useIdempotentAction(importEvents);
  const existing = useMemo(() => new Set(existingKeys), [existingKeys]);
  const defaultYear = Number(semesterStart.slice(0, 4));

  const lines = useMemo(() => parseImport(deferred, defaultYear), [deferred, defaultYear]);
  const okLines = lines.filter((l) => l.ok);
  const errors = lines.filter((l) => !l.ok);
  // Duplicado = já cadastrado ou repetido mais acima no próprio texto (mesma regra do servidor).
  const duplicateLines = useMemo(() => {
    const seen = new Set(existing);
    const dups = new Set<number>();
    for (const l of lines) {
      if (!l.ok) continue;
      const key = duplicateKey(l.day, l.title);
      if (seen.has(key)) dups.add(l.line);
      seen.add(key);
    }
    return dups;
  }, [lines, existing]);
  const duplicates = okLines.filter((l) => duplicateLines.has(l.line));
  const toSave = okLines.length - (skipDuplicates ? duplicates.length : 0);
  const tooMany = okLines.length > IMPORT_MAX_LINES;

  useEffect(() => {
    if (state.ok) {
      toast.success(state.message ?? "Importação concluída.");
      router.push(backHref);
    }
  }, [state, router, backHref]);

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(() => action(formData));
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5">
      <input type="hidden" name="semester_id" value={semesterId} />

      <Field
        id="text"
        label="Uma linha por evento"
        error={state.fieldErrors?.text}
        hint={
          <>
            Formato: <span className="text-foreground font-mono">dd/mm/aaaa; tipo; título</span>. Hora e local são
            opcionais. Tipos: prova, entrega, feriado, aula extra, outro. Dá para colar colunas de planilha.
          </>
        }
      >
        <Textarea
          id="text"
          name="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={EXAMPLE}
          rows={8}
          spellCheck={false}
          className="min-h-44 font-mono text-[0.8rem] leading-relaxed md:text-[0.8rem]"
        />
      </Field>
      {!text ? (
        <button
          type="button"
          onClick={() => setText(EXAMPLE)}
          className="text-primary -mt-3 inline-flex min-h-11 items-center gap-1.5 self-start rounded-lg text-sm font-semibold outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40"
        >
          <Copy className="size-4" aria-hidden /> Usar o exemplo para testar
        </button>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <Field id="practical_group_id" label="Para quem" error={state.fieldErrors?.practical_group_id}>
          <NativeSelect id="practical_group_id" name="practical_group_id" defaultValue="">
            <option value="">Turma toda</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                Só {g.name}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <label className="has-[:focus-visible]:ring-ring/40 flex min-h-11 cursor-pointer items-center justify-between gap-3 self-end rounded-xl border px-3.5 py-2.5 text-sm font-medium has-[:focus-visible]:ring-[3px]">
          Pular os que já existem
          <input
            type="checkbox"
            name="skip_duplicates"
            checked={skipDuplicates}
            onChange={(e) => setSkipDuplicates(e.target.checked)}
            className="accent-primary size-5 cursor-pointer"
          />
        </label>
      </div>

      {lines.length > 0 ? (
        <section aria-labelledby="previa" className="flex flex-col gap-2">
          <div className="flex flex-wrap items-baseline justify-between gap-2 px-1">
            <h2 id="previa" className="text-base font-bold tracking-[-0.01em]">
              Prévia
            </h2>
            <p className="text-muted-foreground text-sm" aria-live="polite">
              <span data-numeric>{okLines.length}</span> {okLines.length === 1 ? "evento" : "eventos"}
              {errors.length > 0 ? (
                <>
                  , <span className="text-destructive font-semibold">{errors.length} com erro</span>
                </>
              ) : null}
              {duplicates.length > 0 ? `, ${duplicates.length} já cadastrado${duplicates.length === 1 ? "" : "s"}` : ""}
            </p>
          </div>
          <ul className="surface squircle flex flex-col overflow-hidden rounded-2xl">
            {lines.map((l) => {
              if (!l.ok) {
                return (
                  <li key={l.line} className="bg-destructive/6 flex items-start gap-3 px-4 py-3 not-first:border-t">
                    <CircleAlert className="text-destructive mt-0.5 size-5 shrink-0" aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="text-destructive block text-sm font-semibold">
                        Linha {l.line}: {l.error}
                      </span>
                      <span className="text-muted-foreground block truncate font-mono text-xs">{l.raw}</span>
                    </span>
                  </li>
                );
              }
              const dup = duplicateLines.has(l.line);
              const outside = l.day < semesterStart || l.day > semesterEnd;
              return (
                <li
                  key={l.line}
                  className={cn("flex items-center gap-3 px-4 py-2.5 not-first:border-t", dup && skipDuplicates && "opacity-55")}
                >
                  <span className="flex w-12 shrink-0 flex-col items-center leading-tight">
                    <span className="text-muted-foreground text-[0.7rem] font-semibold">{WEEKDAYS_SHORT[weekdayOf(l.day)]}</span>
                    <span data-numeric className="text-sm font-bold">
                      {shortDate(l.day)}
                    </span>
                  </span>
                  <span
                    className={cn(
                      "grid size-9 shrink-0 place-items-center rounded-lg [&_svg]:size-4",
                      EVENT_KIND_TONE[l.kind].tile,
                    )}
                  >
                    <KindIcon kind={l.kind} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{l.title}</span>
                    <span className="text-muted-foreground flex flex-wrap gap-x-3 text-xs">
                      <span>{EVENT_KIND_LABEL[l.kind]}</span>
                      <span data-numeric>
                        {l.startTime ? (l.endTime ? `${l.startTime}–${l.endTime}` : l.startTime) : "Dia inteiro"}
                      </span>
                      {l.location ? <span className="truncate">{l.location}</span> : null}
                    </span>
                  </span>
                  {dup ? (
                    <Badge variant="muted">{skipDuplicates ? "Já existe" : "Duplicado"}</Badge>
                  ) : outside ? (
                    <Badge variant="warning">Fora do semestre</Badge>
                  ) : null}
                </li>
              );
            })}
          </ul>
          {errors.length > 0 ? (
            <p className="text-muted-foreground px-1 text-xs">Linhas com erro serão ignoradas. Corrija acima se quiser incluí-las.</p>
          ) : null}
        </section>
      ) : null}

      <FormMessage state={state.ok ? {} : state} />
      {tooMany ? (
        <p role="alert" className="text-destructive text-sm font-medium">
          No máximo {IMPORT_MAX_LINES} eventos por vez. Divida em partes.
        </p>
      ) : null}
      <div className="flex justify-end">
        <SubmitButton pending={pending} pendingText="Importando…" disabled={toSave === 0 || tooMany}>
          {toSave > 0 ? `Cadastrar ${toSave} ${toSave === 1 ? "evento" : "eventos"}` : "Cadastrar eventos"}
        </SubmitButton>
      </div>
    </form>
  );
}
