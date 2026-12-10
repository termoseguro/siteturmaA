"use client";

import { startTransition, useDeferredValue, useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { CircleAlert, Copy, MapPin, Users } from "lucide-react";

import { useIdempotentAction } from "@/components/admin/use-idempotent-action";
import { Field } from "@/components/forms/field";
import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import {
  classUnits,
  estimateTotalClasses,
  normalizeText,
  parseScheduleImport,
  resolveSchedule,
  SCHEDULE_IMPORT_MAX_LINES,
  WEEKDAY_SHORT,
} from "@/lib/schedule/rules";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { importSchedule } from "@/server/actions/subjects";

const EXAMPLE = `seg; 08:00-10:00; Anatomia I; Sala 3
seg; 10:00-12:00; Bioquímica; Sala 3
ter; 14:00-17:00; Anatomia I; Lab. de Anatomia; G1
ter; 14:00-17:00; Histologia; Lab. de Microscopia; G2
qua; 08:00-10:00; Fisiologia; Auditório`;

type Option = { id: string; name: string };

/**
 * Importação rápida da grade: "dia; início-fim; matéria; sala; grupo", com prévia.
 * O mesmo parser roda aqui e no servidor; o que a prévia mostra é o que será salvo.
 */
export function ScheduleImportForm({
  semesterId,
  semesterDays,
  subjects,
  groups,
  existingKeys,
  backHref,
}: {
  semesterId: string;
  semesterDays: number;
  subjects: Option[];
  groups: Option[];
  existingKeys: string[];
  backHref: string;
}) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [createSubjects, setCreateSubjects] = useState(true);
  const deferred = useDeferredValue(text);
  const [state, action, pending] = useIdempotentAction(importSchedule);
  const existing = useMemo(() => new Set(existingKeys), [existingKeys]);

  const lines = useMemo(() => resolveSchedule(parseScheduleImport(deferred), subjects, groups), [deferred, subjects, groups]);
  const okLines = lines.filter((l) => l.ok);
  const errors = lines.filter((l) => !l.ok);

  const duplicateLines = useMemo(() => {
    const seen = new Set(existing);
    const dups = new Set<number>();
    for (const l of lines) {
      if (!l.ok) continue;
      if (seen.has(l.key)) dups.add(l.line);
      seen.add(l.key);
    }
    return dups;
  }, [lines, existing]);

  // Matérias novas e a carga estimada (horas por semana × semanas do semestre).
  const newSubjects = useMemo(() => {
    const map = new Map<string, { name: string; weekly: number }>();
    for (const l of okLines) {
      if (l.subjectId || (skipDuplicates && duplicateLines.has(l.line))) continue;
      const k = normalizeText(l.subjectName);
      const m = map.get(k) ?? { name: l.subjectName, weekly: 0 };
      m.weekly += classUnits(l.start, l.end);
      map.set(k, m);
    }
    return [...map.values()];
  }, [okLines, skipDuplicates, duplicateLines]);

  const duplicates = okLines.filter((l) => duplicateLines.has(l.line));
  const toSave = okLines.length - (skipDuplicates ? duplicates.length : 0);
  const tooMany = okLines.length > SCHEDULE_IMPORT_MAX_LINES;
  const blockedByNew = newSubjects.length > 0 && !createSubjects;

  useEffect(() => {
    if (state.ok) {
      toast.success(state.message ?? "Grade importada.");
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
        label="Uma linha por aula"
        error={state.fieldErrors?.text}
        hint={
          <>
            Formato: <span className="text-foreground font-mono">dia; início-fim; matéria; sala; grupo</span>. Sala e grupo
            são opcionais; sem grupo vale para a turma toda. Dá para colar colunas de planilha.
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
        <Toggle name="skip_duplicates" checked={skipDuplicates} onChange={setSkipDuplicates}>
          Pular os que já existem
        </Toggle>
        <Toggle name="create_subjects" checked={createSubjects} onChange={setCreateSubjects}>
          Criar matérias que faltam
        </Toggle>
      </div>

      {lines.length > 0 ? (
        <section aria-labelledby="previa" className="flex flex-col gap-2">
          <div className="flex flex-wrap items-baseline justify-between gap-2 px-1">
            <h2 id="previa" className="text-base font-bold tracking-[-0.01em]">
              Prévia
            </h2>
            <p className="text-muted-foreground text-sm" aria-live="polite">
              <span data-numeric>{okLines.length}</span> {okLines.length === 1 ? "aula" : "aulas"}
              {errors.length > 0 ? (
                <>
                  , <span className="text-destructive font-semibold">{errors.length} com erro</span>
                </>
              ) : null}
              {duplicates.length > 0 ? `, ${duplicates.length} já cadastrada${duplicates.length === 1 ? "" : "s"}` : ""}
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
              return (
                <li
                  key={l.line}
                  className={cn("flex items-center gap-3 px-4 py-2.5 not-first:border-t", dup && skipDuplicates && "opacity-55")}
                >
                  <span className="flex w-14 shrink-0 flex-col leading-tight">
                    <span className="text-muted-foreground text-[0.7rem] font-semibold">{WEEKDAY_SHORT[l.weekday]}</span>
                    <span data-numeric className="text-sm font-bold">
                      {l.start}
                    </span>
                    <span data-numeric className="text-muted-foreground text-xs">
                      {l.end}
                    </span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{l.subjectName}</span>
                    <span className="text-muted-foreground flex flex-wrap items-center gap-x-3 text-xs">
                      {l.room ? (
                        <span className="inline-flex min-w-0 items-center gap-1">
                          <MapPin className="size-3.5 shrink-0" aria-hidden />
                          <span className="truncate">{l.room}</span>
                        </span>
                      ) : null}
                      <span className="inline-flex items-center gap-1">
                        <Users className="size-3.5 shrink-0" aria-hidden />
                        {l.groupName ?? "Turma toda"}
                      </span>
                    </span>
                  </span>
                  {dup ? (
                    <Badge variant="muted">{skipDuplicates ? "Já existe" : "Duplicada"}</Badge>
                  ) : !l.subjectId ? (
                    <Badge variant={createSubjects ? "secondary" : "warning"}>Matéria nova</Badge>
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

      {newSubjects.length > 0 ? (
        <section aria-labelledby="novas" className="bg-secondary/60 squircle flex flex-col gap-2 rounded-2xl p-4">
          <h2 id="novas" className="text-sm font-bold">
            {createSubjects
              ? `${newSubjects.length} ${newSubjects.length === 1 ? "matéria será criada" : "matérias serão criadas"}`
              : "Matérias que ainda não existem"}
          </h2>
          <ul className="flex flex-col gap-1 text-sm">
            {newSubjects.map((m) => (
              <li key={m.name} className="flex justify-between gap-3">
                <span className="truncate font-medium">{m.name}</span>
                <span data-numeric className="text-muted-foreground shrink-0">
                  {estimateTotalClasses(m.weekly, semesterDays)} aulas (estimado)
                </span>
              </li>
            ))}
          </ul>
          <p className="text-muted-foreground text-xs text-pretty">
            {createSubjects
              ? "Carga estimada pela grade, com limite de 25%. Confira professor e carga depois em cada matéria."
              : "Marque “Criar matérias que faltam” ou cadastre-as antes de importar."}
          </p>
        </section>
      ) : null}

      <FormMessage state={state.ok ? {} : state} />
      {tooMany ? (
        <p role="alert" className="text-destructive text-sm font-medium">
          No máximo {SCHEDULE_IMPORT_MAX_LINES} aulas por vez. Divida em partes.
        </p>
      ) : null}
      <div className="flex justify-end">
        <SubmitButton pending={pending} pendingText="Importando…" disabled={toSave === 0 || tooMany || blockedByNew}>
          {toSave > 0 ? `Cadastrar ${toSave} ${toSave === 1 ? "aula" : "aulas"}` : "Cadastrar aulas"}
        </SubmitButton>
      </div>
    </form>
  );
}

function Toggle({
  name,
  checked,
  onChange,
  children,
}: {
  name: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  children: ReactNode;
}) {
  return (
    <label className="has-[:focus-visible]:ring-ring/40 flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-sm font-medium has-[:focus-visible]:ring-[3px]">
      {children}
      <input
        type="checkbox"
        name={name}
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="accent-primary size-5 cursor-pointer"
      />
    </label>
  );
}
