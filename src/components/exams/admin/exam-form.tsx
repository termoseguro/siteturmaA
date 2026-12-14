"use client";

import { startTransition, useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

import { useIdempotentAction } from "@/components/admin/use-idempotent-action";
import { Field } from "@/components/forms/field";
import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { EXAM_KIND_LABEL, EXAM_KINDS, type ExamKind } from "@/lib/exams";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { saveExam, type ExamActionState } from "@/server/actions/exams";

export type ExamFormValues = {
  id?: string;
  subjectId: string;
  kind: ExamKind;
  label: string;
  groupId: string;
  hasDate: boolean;
  date: string;
  startTime: string;
  endTime: string;
  location: string;
  content: string;
  status: "rascunho" | "publicado";
};

type Option = { id: string; name: string };

/**
 * Publicar/editar a matéria de uma prova. Data e hora no fuso da turma (o servidor converte).
 * Com data, a prova entra sozinha na Agenda (trigger no banco).
 */
export function ExamForm({
  subjects,
  groups,
  initial,
  hasWhatsAppGroups,
}: {
  subjects: Option[];
  groups: Option[];
  initial: ExamFormValues;
  hasWhatsAppGroups: boolean;
}) {
  const router = useRouter();
  const [state, action, pending] = useIdempotentAction(saveExam);
  const [kind, setKind] = useState<ExamKind>(initial.kind);
  const [hasDate, setHasDate] = useState(initial.hasDate);
  const err = state.fieldErrors ?? {};
  const isEdit = Boolean(initial.id);

  const handled = useRef(state);
  useEffect(() => {
    if (!state.ok || handled.current === state) return;
    handled.current = state;
    toast.success(state.message ?? "Prova salva.");
    const id = (state as ExamActionState).id;
    // Prova nova: abre a edição para anexar a lista de temas. Edição: volta para a lista.
    router.push(!isEdit && id ? `/admin/provas/${id}?nova=1` : "/admin/provas");
  }, [state, router, isEdit]);

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    formData.set("status", submitter?.value === "rascunho" ? "rascunho" : "publicado");
    startTransition(() => action(formData));
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5">
      {initial.id ? <input type="hidden" name="id" value={initial.id} /> : null}

      <Field id="subject_id" label="Matéria" error={err.subject_id}>
        <NativeSelect id="subject_id" name="subject_id" defaultValue={initial.subjectId} required>
          <option value="" disabled>
            Escolha a matéria
          </option>
          {subjects.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </NativeSelect>
      </Field>

      <fieldset className="flex flex-col gap-2">
        <legend className="text-foreground/90 mb-2 text-sm font-semibold">Qual prova</legend>
        <div className="flex flex-wrap gap-2">
          {EXAM_KINDS.map((k) => (
            <label
              key={k}
              className={cn(
                "has-[:focus-visible]:ring-ring/40 inline-flex h-10 cursor-pointer items-center rounded-full border px-3.5 text-sm font-semibold transition-colors has-[:focus-visible]:ring-[3px]",
                kind === k ? "border-primary bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:text-foreground",
              )}
            >
              <input type="radio" name="kind" value={k} checked={kind === k} onChange={() => setKind(k)} className="sr-only" />
              {EXAM_KIND_LABEL[k]}
            </label>
          ))}
        </div>
        {err.kind ? <p className="text-destructive text-xs font-medium">{err.kind}</p> : null}
      </fieldset>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field
          id="label"
          label={kind === "outra" ? "Nome da prova" : "Complemento"}
          optional={kind !== "outra"}
          error={err.label}
          hint={kind === "outra" ? undefined : "Só se tiver mais de uma P1, por exemplo prática e teórica."}
        >
          <Input
            id="label"
            name="label"
            defaultValue={initial.label}
            maxLength={60}
            required={kind === "outra"}
            placeholder={kind === "outra" ? "Ex.: OSCE, Seminário avaliativo" : "Ex.: prática"}
          />
        </Field>
        <Field
          id="practical_group_id"
          label="Para quem"
          hint={groups.length === 0 ? "Sem grupos práticos neste semestre." : undefined}
        >
          <NativeSelect id="practical_group_id" name="practical_group_id" defaultValue={initial.groupId}>
            <option value="">Turma toda</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                Só {g.name}
              </option>
            ))}
          </NativeSelect>
        </Field>
      </div>

      <label className="has-[:focus-visible]:ring-ring/40 flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-sm font-medium has-[:focus-visible]:ring-[3px]">
        <span>
          A data já foi divulgada
          <span className="text-muted-foreground block text-xs font-normal">Com data, a prova entra na Agenda da turma.</span>
        </span>
        <input
          type="checkbox"
          name="has_date"
          checked={hasDate}
          onChange={(e) => setHasDate(e.target.checked)}
          className="accent-primary size-5 shrink-0 cursor-pointer"
        />
      </label>

      {hasDate ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <Field id="date" label="Data" error={err.date} className="col-span-2 sm:col-span-1">
            <Input id="date" name="date" type="date" defaultValue={initial.date} required />
          </Field>
          <Field id="start_time" label="Começa às" optional error={err.start_time}>
            <Input id="start_time" name="start_time" type="time" defaultValue={initial.startTime} />
          </Field>
          <Field id="end_time" label="Termina às" optional error={err.end_time}>
            <Input id="end_time" name="end_time" type="time" defaultValue={initial.endTime} />
          </Field>
          <Field id="location" label="Local" optional error={err.location} className="col-span-2 sm:col-span-3">
            <Input id="location" name="location" defaultValue={initial.location} placeholder="Ex.: Sala 204, Bloco B" maxLength={120} />
          </Field>
        </div>
      ) : null}

      <Field
        id="content_md"
        label="O que cai na prova"
        optional
        error={err.content_md}
        hint="Um tema por linha, começando com hífen. **negrito** também funciona. Pode colar a lista que o professor passou."
      >
        <Textarea
          id="content_md"
          name="content_md"
          defaultValue={initial.content}
          maxLength={8000}
          rows={8}
          placeholder={"- Membro superior: ossos e músculos\n- Plexo braquial\n- Aulas de 03/02 a 10/03"}
        />
      </Field>

      <label className="has-[:focus-visible]:ring-ring/40 flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-sm font-medium has-[:focus-visible]:ring-[3px]">
        <span>
          Avisar no grupo do WhatsApp
          <span className="text-muted-foreground block text-xs font-normal">
            {hasWhatsAppGroups
              ? "Manda a matéria no grupo da turma (ou do grupo prático). Se mudar data, local ou matéria, avisa de novo."
              : "Ainda não há grupo de WhatsApp cadastrado. Fica marcado e vale quando houver."}
          </span>
        </span>
        <input type="checkbox" name="notify" defaultChecked className="accent-primary size-5 shrink-0 cursor-pointer" />
      </label>

      <FormMessage state={state.ok ? {} : state} />
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="ghost" onClick={() => router.push("/admin/provas")}>
          Voltar
        </Button>
        <SubmitButton pending={pending} pendingText="Salvando…" variant="outline" value="rascunho">
          {initial.status === "publicado" && isEdit ? "Tirar do ar (rascunho)" : "Salvar rascunho"}
        </SubmitButton>
        <SubmitButton pending={pending} pendingText="Publicando…" value="publicado">
          {isEdit && initial.status === "publicado" ? "Salvar alterações" : "Publicar"}
        </SubmitButton>
      </div>
    </form>
  );
}
