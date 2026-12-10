"use client";

import { startTransition, useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

import { useIdempotentAction } from "@/components/admin/use-idempotent-action";
import { CLASSIFIED_TONE, ClassifiedIcon } from "@/components/classifieds/category-icon";
import { PhotoPicker } from "@/components/classifieds/photo-picker";
import { Field } from "@/components/forms/field";
import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import {
  CATEGORIES_WITH_PRICE,
  CLASSIFIED_CATEGORIES,
  CLASSIFIED_CATEGORY_LABEL,
  CURRENCIES,
  CURRENCY_LABEL,
  type ClassifiedCategory,
} from "@/lib/classifieds";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { saveClassified } from "@/server/actions/classifieds";

export type ClassifiedFormValues = {
  id?: string;
  category: ClassifiedCategory;
  title: string;
  body: string;
  price: string;
  currency: string;
  photoUrl?: string | null;
};

const PLACEHOLDER: Record<ClassifiedCategory, string> = {
  venda: "Ex.: Jaleco tamanho M, usado 1 semestre",
  procura: "Ex.: Procuro livro de Anatomia (Netter)",
  servico: "Ex.: Aulas de espanhol e guarani",
  moradia: "Ex.: Quarto para dividir perto da faculdade",
  carona: "Ex.: Carona de Foz, saio 7h pela ponte",
  achados: "Ex.: Achei um estojo azul na sala 3",
  outro: "Ex.: Doação de material de desenho",
};

export function ClassifiedForm({
  userId,
  initial,
  doneHref,
}: {
  userId: string;
  initial: ClassifiedFormValues;
  /** Para onde ir depois de salvar; ":id" vira o id do anúncio. */
  doneHref: string;
}) {
  const router = useRouter();
  const [state, action, pending] = useIdempotentAction(saveClassified);
  const [category, setCategory] = useState<ClassifiedCategory>(initial.category);
  const err = state.fieldErrors ?? {};
  const showPrice = CATEGORIES_WITH_PRICE.includes(category);

  useEffect(() => {
    if (state.ok) {
      toast.success(state.message ?? "Anúncio salvo.");
      const id = "id" in state && typeof state.id === "string" ? state.id : "";
      router.push(doneHref.replace(":id", id));
    }
  }, [state, router, doneHref]);

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(() => action(formData));
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5">
      {initial.id ? <input type="hidden" name="id" value={initial.id} /> : null}

      <fieldset>
        <legend className="text-foreground/90 mb-2 text-sm font-semibold">Tipo de anúncio</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {CLASSIFIED_CATEGORIES.map((c) => (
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
              <span className={cn("grid size-7 shrink-0 place-items-center rounded-lg [&_svg]:size-4", CLASSIFIED_TONE[c])}>
                <ClassifiedIcon category={c} />
              </span>
              {CLASSIFIED_CATEGORY_LABEL[c]}
            </label>
          ))}
        </div>
        {err.category ? <p className="text-destructive mt-1.5 text-xs font-medium">{err.category}</p> : null}
      </fieldset>

      <Field id="title" label="Título" error={err.title}>
        <Input id="title" name="title" defaultValue={initial.title} placeholder={PLACEHOLDER[category]} maxLength={80} required />
      </Field>

      <Field id="body" label="Detalhes" optional error={err.body} hint="Estado, tamanho, horário, onde entregar…">
        <Textarea id="body" name="body" defaultValue={initial.body} rows={4} maxLength={1000} />
      </Field>

      {showPrice ? (
        <div className="grid grid-cols-[1fr_auto] items-start gap-2">
          <Field id="price" label="Preço" optional error={err.price} hint="Deixe vazio para “a combinar”; 0 = grátis.">
            <Input id="price" name="price" defaultValue={initial.price} inputMode="decimal" placeholder="0,00" autoComplete="off" />
          </Field>
          <Field id="currency" label="Moeda">
            <NativeSelect id="currency" name="currency" defaultValue={initial.currency || "BRL"}>
              {CURRENCIES.map((c) => (
                <option key={c} value={c}>
                  {CURRENCY_LABEL[c]}
                </option>
              ))}
            </NativeSelect>
          </Field>
        </div>
      ) : null}

      <PhotoPicker userId={userId} initialUrl={initial.photoUrl} />

      <p className="text-muted-foreground text-xs text-pretty">
        Os colegas falam com você pelo WhatsApp do seu perfil (se ele não estiver oculto). O anúncio fica no ar por 30 dias
        e você pode ter até 3 ativos. Nada de itens proibidos ou ofensivos: a turma pode denunciar.
      </p>

      <FormMessage state={state.ok ? {} : state} />
      <SubmitButton pending={pending} pendingText="Salvando…" variant="brand" size="lg">
        {initial.id ? "Salvar alterações" : "Publicar anúncio"}
      </SubmitButton>
    </form>
  );
}
