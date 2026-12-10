"use client";

import { startTransition, useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";

import { useIdempotentAction } from "@/components/admin/use-idempotent-action";
import { Field } from "@/components/forms/field";
import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SUBJECT_COLOR_LABEL, SUBJECT_COLORS, SUBJECT_TONE, type SubjectColor } from "@/lib/schedule/colors";
import { maxAbsences } from "@/lib/schedule/rules";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { saveSubject } from "@/server/actions/subjects";

export type SubjectFormValues = {
  id?: string;
  name: string;
  code: string;
  professor: string;
  totalClasses: string;
  maxAbsencePct: string;
  /** "" = automática. */
  color: SubjectColor | "";
};

/** Criar/editar matéria. Mostra na hora quantas faltas a carga e o percentual permitem. */
export function SubjectForm({
  semesterId,
  initial,
  autoColor,
  weeklyHours,
  semesterWeeks,
  backHref,
}: {
  semesterId: string;
  initial: SubjectFormValues;
  /** Cor que o app usa quando "Automática" está marcada. */
  autoColor: SubjectColor;
  weeklyHours?: number;
  semesterWeeks: number;
  backHref: string;
}) {
  const router = useRouter();
  const [state, action, pending] = useIdempotentAction(saveSubject);
  const [total, setTotal] = useState(initial.totalClasses);
  const [percent, setPercent] = useState(initial.maxAbsencePct);
  const [color, setColor] = useState<SubjectColor | "">(initial.color);
  const err = state.fieldErrors ?? {};

  useEffect(() => {
    if (state.ok) {
      toast.success(state.message ?? "Matéria salva.");
      router.push(backHref);
    }
  }, [state, router, backHref]);

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(() => action(formData));
  }

  const totalNum = Number(total);
  const pctNum = Number(percent.replace(",", "."));
  const limit = Number.isFinite(totalNum) && totalNum > 0 && Number.isFinite(pctNum) ? maxAbsences(totalNum, pctNum) : null;
  const suggestion = weeklyHours && weeklyHours > 0 ? weeklyHours * semesterWeeks : null;

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5">
      {initial.id ? <input type="hidden" name="id" value={initial.id} /> : null}
      <input type="hidden" name="semester_id" value={semesterId} />

      <Field id="name" label="Nome" error={err.name}>
        <Input id="name" name="name" defaultValue={initial.name} placeholder="Ex.: Anatomia I" maxLength={80} required autoFocus={!initial.id} />
      </Field>

      <div className="grid gap-3 sm:grid-cols-[1fr_10rem]">
        <Field id="professor" label="Professor" optional error={err.professor}>
          <Input id="professor" name="professor" defaultValue={initial.professor} placeholder="Ex.: Dra. Ana Souza" maxLength={80} />
        </Field>
        <Field id="code" label="Código" optional error={err.code}>
          <Input id="code" name="code" defaultValue={initial.code} placeholder="Ex.: MED101" maxLength={20} />
        </Field>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Field
          id="total_classes"
          label="Carga horária (aulas)"
          error={err.total_classes}
          hint={
            suggestion ? (
              <>
                Pela grade: {weeklyHours}h por semana × {semesterWeeks} semanas ={" "}
                <button
                  type="button"
                  onClick={() => setTotal(String(suggestion))}
                  className="text-primary rounded font-semibold underline decoration-primary/30 underline-offset-2 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40"
                >
                  usar {suggestion}
                </button>
              </>
            ) : (
              "Uma aula de 2h conta 2."
            )
          }
        >
          <Input
            id="total_classes"
            name="total_classes"
            type="number"
            inputMode="numeric"
            min={1}
            max={2000}
            value={total}
            onChange={(e) => setTotal(e.target.value)}
            required
          />
        </Field>
        <Field id="max_absence_pct" label="Limite de faltas (%)" error={err.max_absence_pct} hint="Padrão: 25%.">
          <Input
            id="max_absence_pct"
            name="max_absence_pct"
            inputMode="decimal"
            value={percent}
            onChange={(e) => setPercent(e.target.value)}
            required
          />
        </Field>
      </div>

      <p className="bg-secondary text-secondary-foreground squircle rounded-xl px-3.5 py-3 text-sm font-medium" aria-live="polite">
        {limit === null ? (
          "Preencha a carga e o percentual para ver o limite."
        ) : (
          <>
            O aluno pode faltar até <strong data-numeric className="font-extrabold">{limit}</strong>{" "}
            {limit === 1 ? "aula" : "aulas"} nesta matéria.
          </>
        )}
      </p>

      <fieldset className="flex flex-col gap-2">
        <legend className="text-foreground/90 mb-2 text-sm font-semibold">Cor</legend>
        <div className="flex flex-wrap gap-2">
          <ColorOption value="" label="Automática" swatch={autoColor} checked={color === ""} onChange={setColor} />
          {SUBJECT_COLORS.map((c) => (
            <ColorOption key={c} value={c} label={SUBJECT_COLOR_LABEL[c]} swatch={c} checked={color === c} onChange={setColor} />
          ))}
        </div>
        {err.color ? <p className="text-destructive text-xs font-medium">{err.color}</p> : null}
      </fieldset>

      <FormMessage state={state.ok ? {} : state} />
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="ghost" onClick={() => router.push(backHref)}>
          Voltar
        </Button>
        <SubmitButton pending={pending} pendingText="Salvando…">
          {initial.id ? "Salvar alterações" : "Criar matéria"}
        </SubmitButton>
      </div>
    </form>
  );
}

function ColorOption({
  value,
  label,
  swatch,
  checked,
  onChange,
}: {
  value: SubjectColor | "";
  label: string;
  swatch: SubjectColor;
  checked: boolean;
  onChange: (v: SubjectColor | "") => void;
}) {
  return (
    <label
      className={cn(
        "has-[:focus-visible]:ring-ring/40 inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border pr-3.5 pl-1.5 text-sm font-semibold transition-colors has-[:focus-visible]:ring-[3px]",
        checked ? "border-foreground/30 bg-accent text-foreground" : "bg-card text-muted-foreground hover:text-foreground",
      )}
    >
      <input type="radio" name="color" value={value} checked={checked} onChange={() => onChange(value)} className="sr-only" />
      <span aria-hidden className={cn("grid size-7 place-items-center rounded-full text-white", SUBJECT_TONE[swatch].fill)}>
        {checked ? <Check className="size-4 dark:text-black" strokeWidth={2.6} /> : null}
      </span>
      {label}
    </label>
  );
}
