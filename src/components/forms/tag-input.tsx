"use client";

import { useId, useState, type KeyboardEvent } from "react";
import { Plus, X } from "lucide-react";

import { TAG_MAX_LENGTH } from "@/lib/social";
import { cn } from "@/lib/utils";

/**
 * Etiquetas digitadas: Enter ou vírgula adiciona, o "x" remove.
 * Cada etiqueta vai num <input hidden name={name}> (FormData.getAll no servidor).
 */
export function TagInput({
  id,
  name,
  defaultValue = [],
  limit,
  placeholder,
  suggestions = [],
  "aria-describedby": describedBy,
}: {
  id: string;
  name: string;
  defaultValue?: string[];
  limit: number;
  placeholder?: string;
  /** Atalhos clicáveis para começar (somem quando já escolhidos). */
  suggestions?: string[];
  "aria-describedby"?: string;
}) {
  const [tags, setTags] = useState<string[]>(defaultValue);
  const [draft, setDraft] = useState("");
  const listId = useId();
  const full = tags.length >= limit;

  function add(raw: string) {
    const v = raw.replace(/\s+/g, " ").trim().slice(0, TAG_MAX_LENGTH);
    if (!v || full) return;
    if (tags.some((t) => t.toLocaleLowerCase("pt-BR") === v.toLocaleLowerCase("pt-BR"))) return;
    setTags([...tags, v]);
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      add(draft);
      setDraft("");
    } else if (e.key === "Backspace" && !draft && tags.length) {
      setTags(tags.slice(0, -1));
    }
  }

  const freeSuggestions = suggestions.filter(
    (s) => !tags.some((t) => t.toLocaleLowerCase("pt-BR") === s.toLocaleLowerCase("pt-BR")),
  );

  return (
    <div className="flex flex-col gap-2">
      {tags.map((t) => (
        <input key={t} type="hidden" name={name} value={t} />
      ))}
      <div
        className={cn(
          "border-input bg-card focus-within:ring-ring/40 focus-within:border-ring flex min-h-11 flex-wrap items-center gap-1.5 rounded-xl border px-2 py-1.5 focus-within:ring-[3px]",
        )}
      >
        <ul id={listId} aria-label="Escolhidas" className="contents">
          {tags.map((t) => (
            <li key={t} className="bg-primary/10 text-primary inline-flex h-8 items-center gap-1 rounded-full pr-1 pl-3 text-sm font-semibold">
              {t}
              <button
                type="button"
                onClick={() => setTags(tags.filter((x) => x !== t))}
                aria-label={`Remover ${t}`}
                className="hover:bg-primary/15 focus-visible:ring-ring/40 grid size-6 place-items-center rounded-full outline-none focus-visible:ring-2"
              >
                <X className="size-3.5" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
        <input
          id={id}
          value={draft}
          onChange={(e) => setDraft(e.target.value.replace(",", ""))}
          onKeyDown={onKeyDown}
          onBlur={() => {
            add(draft);
            setDraft("");
          }}
          disabled={full}
          maxLength={TAG_MAX_LENGTH}
          enterKeyHint="done"
          aria-describedby={describedBy}
          placeholder={full ? `Limite de ${limit}` : tags.length ? "Adicionar mais" : placeholder}
          className="placeholder:text-muted-foreground min-w-32 flex-1 bg-transparent px-1.5 text-base outline-none sm:text-sm"
        />
      </div>
      {freeSuggestions.length > 0 && !full ? (
        <div className="flex flex-wrap gap-1.5">
          {freeSuggestions.slice(0, 6).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => add(s)}
              className="text-muted-foreground hover:text-foreground focus-visible:ring-ring/40 inline-flex h-8 items-center gap-1 rounded-full border border-dashed px-2.5 text-xs font-semibold outline-none focus-visible:ring-[3px]"
            >
              <Plus className="size-3" aria-hidden />
              {s}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
