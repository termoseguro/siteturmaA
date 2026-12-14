"use client";

import { Heart, Users } from "lucide-react";

import {
  RELATIONSHIP_LABEL,
  RELATIONSHIP_STATUSES,
  VISIBILITY_LABEL,
  type RelationshipStatus,
  type RelationshipVisibility,
} from "@/lib/relationship";
import { cn } from "@/lib/utils";

const pill =
  "has-[:checked]:border-primary/50 has-[:checked]:bg-primary/8 has-[:checked]:text-primary has-[:focus-visible]:ring-ring/40 text-muted-foreground inline-flex h-10 cursor-pointer items-center rounded-full border px-3.5 text-sm font-semibold transition-colors select-none has-[:focus-visible]:ring-[3px]";

/**
 * Estado civil: pílulas de escolha única + "quem vê". Radios de verdade (teclado e leitor
 * de tela funcionam), então serve tanto dentro de um <form> (pelos `name`) quanto controlado.
 */
export function RelationshipPicker({
  idPrefix,
  status,
  visibility,
  onChange,
  names,
}: {
  idPrefix: string;
  status: RelationshipStatus | "";
  visibility: RelationshipVisibility;
  onChange: (status: RelationshipStatus | "", visibility: RelationshipVisibility) => void;
  /** Para enviar junto com um formulário. */
  names?: { status: string; visibility: string };
}) {
  const statusName = names?.status ?? `${idPrefix}-status`;
  const visName = names?.visibility ?? `${idPrefix}-visibility`;
  return (
    <div className="flex flex-col gap-4">
      <fieldset className="flex flex-col gap-2">
        <legend className="text-foreground/90 mb-2 text-sm font-semibold">
          Estado civil <span className="text-muted-foreground font-normal">(opcional)</span>
        </legend>
        <div className="flex flex-wrap gap-2">
          {RELATIONSHIP_STATUSES.map((s) => (
            <label key={s} className={pill}>
              <input
                type="radio"
                name={statusName}
                value={s}
                checked={status === s}
                onChange={() => onChange(s, visibility)}
                className="sr-only"
              />
              {RELATIONSHIP_LABEL[s]}
            </label>
          ))}
          <label className={cn(pill, "border-dashed")}>
            <input type="radio" name={statusName} value="" checked={status === ""} onChange={() => onChange("", visibility)} className="sr-only" />
            Prefiro não dizer
          </label>
        </div>
      </fieldset>

      {status ? (
        <fieldset className="flex flex-col gap-2">
          <legend className="text-foreground/90 mb-2 text-sm font-semibold">Quem vê</legend>
          <div className="bg-muted grid grid-cols-2 gap-1 rounded-xl p-1">
            {(["crush", "turma"] as const).map((v) => (
              <label
                key={v}
                className="has-[:checked]:bg-card has-[:checked]:shadow-card has-[:checked]:text-foreground has-[:focus-visible]:ring-ring/40 text-muted-foreground flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-2 text-sm font-semibold transition-colors has-[:focus-visible]:ring-[3px] [&_svg]:size-4"
              >
                <input type="radio" name={visName} value={v} checked={visibility === v} onChange={() => onChange(status, v)} className="sr-only" />
                {v === "crush" ? <Heart aria-hidden /> : <Users aria-hidden />}
                {VISIBILITY_LABEL[v]}
              </label>
            ))}
          </div>
          <p className="text-muted-foreground text-[0.8rem] text-pretty">
            {visibility === "crush"
              ? "Só aparece para quem também entrou no Crush secreto."
              : "Aparece no seu perfil do carômetro para os colegas aprovados."}
          </p>
        </fieldset>
      ) : null}
    </div>
  );
}
