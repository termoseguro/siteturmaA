"use client";

import { startTransition, useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

import { useIdempotentAction } from "@/components/admin/use-idempotent-action";
import { CheckboxField } from "@/components/forms/checkbox-field";
import { Field } from "@/components/forms/field";
import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { CATEGORY_TONE, CategoryIcon } from "@/components/links/category-icon";
import { StepsPreview } from "@/components/links/admin/steps-preview";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { LINK_CATEGORIES, LINK_CATEGORY_LABEL, type LinkCategory } from "@/lib/links/categories";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { saveLink } from "@/server/actions/links";

export type LinkFormValues = {
  id?: string;
  category: LinkCategory;
  title: string;
  url: string;
  body_md: string;
  scope: string; // "all" ou id do semestre
  is_published: boolean;
  include_in_kb: boolean;
};

const STEPS_PLACEHOLDER = `1. Entre no portal do aluno
2. Vá em **Requerimentos** > Atestado médico
3. Anexe o atestado em até 3 dias úteis`;

export function LinkForm({
  initial,
  semesters,
  backHref,
}: {
  initial: LinkFormValues;
  semesters: { id: string; label: string; is_active: boolean }[];
  backHref: string;
}) {
  const router = useRouter();
  const [state, action, pending] = useIdempotentAction(saveLink);
  const [category, setCategory] = useState<LinkCategory>(initial.category);
  const [body, setBody] = useState(initial.body_md);
  const err = state.fieldErrors ?? {};

  useEffect(() => {
    if (state.ok) {
      toast.success(state.message ?? "Link salvo.");
      router.push(backHref);
    }
  }, [state, router, backHref]);

  // onSubmit (em vez de action=) para o React não limpar os campos quando há erro de validação.
  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(() => action(formData));
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5">
      {initial.id ? <input type="hidden" name="id" value={initial.id} /> : null}

      <fieldset>
        <legend className="text-foreground/90 mb-2 text-sm font-semibold">Categoria</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {LINK_CATEGORIES.map((c) => (
            <label
              key={c}
              className={cn(
                "has-[:focus-visible]:ring-ring/40 flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-sm font-semibold transition-colors has-[:focus-visible]:ring-[3px]",
                category === c ? "border-primary/50 bg-primary/5" : "bg-card text-muted-foreground hover:text-foreground",
              )}
            >
              <input
                type="radio"
                name="category"
                value={c}
                checked={category === c}
                onChange={() => setCategory(c)}
                className="sr-only"
              />
              <span className={cn("grid size-7 shrink-0 place-items-center rounded-lg [&_svg]:size-4", CATEGORY_TONE[c])}>
                <CategoryIcon category={c} />
              </span>
              {LINK_CATEGORY_LABEL[c]}
            </label>
          ))}
        </div>
        {err.category ? <p className="text-destructive mt-1.5 text-xs font-medium">{err.category}</p> : null}
      </fieldset>

      <Field id="title" label="Título" error={err.title}>
        <Input id="title" name="title" defaultValue={initial.title} placeholder="Ex.: Como entregar atestado" maxLength={100} required />
      </Field>

      <Field id="url" label="Link" optional error={err.url} hint="Site, e-mail (mailto:) ou telefone (tel:).">
        <Input id="url" name="url" defaultValue={initial.url} placeholder="https://" inputMode="url" autoComplete="off" />
      </Field>

      <Field
        id="body_md"
        label="Passo a passo"
        optional
        error={err.body_md}
        hint="Uma etapa por linha começando com 1., 2.… Use **negrito** para destacar."
      >
        <Textarea
          id="body_md"
          name="body_md"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder={STEPS_PLACEHOLDER}
          rows={5}
          maxLength={5000}
        />
      </Field>
      {body.trim() ? <StepsPreview text={body} /> : null}

      <Field id="scope" label="Vale para">
        <NativeSelect id="scope" name="scope" defaultValue={initial.scope}>
          <option value="all">Todos os semestres</option>
          {semesters.map((s) => (
            <option key={s.id} value={s.id}>
              Só {s.label}
              {s.is_active ? " (ativo)" : ""}
            </option>
          ))}
        </NativeSelect>
      </Field>

      <div className="flex flex-col gap-2">
        <CheckboxField
          id="is_published"
          name="is_published"
          defaultChecked={initial.is_published}
          label="Visível para a turma"
          description="Desmarque para deixar como rascunho."
        />
        <CheckboxField
          id="include_in_kb"
          name="include_in_kb"
          defaultChecked={initial.include_in_kb}
          label="O bot pode usar nas respostas"
          description="Entra na base de conhecimento do chatbot quando ele for ativado."
        />
      </div>

      <FormMessage state={state.ok ? {} : state} />
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="ghost" onClick={() => router.push(backHref)}>
          Voltar
        </Button>
        <SubmitButton pending={pending} pendingText="Salvando…">
          {initial.id ? "Salvar alterações" : "Criar link"}
        </SubmitButton>
      </div>
    </form>
  );
}
