"use client";

import { startTransition, useEffect, useState, type FormEvent } from "react";
import { PartyPopper, X } from "lucide-react";

import { useIdempotentAction } from "@/components/admin/use-idempotent-action";
import { PhotoPicker } from "@/components/classifieds/photo-picker";
import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/lib/toast";
import { createPost } from "@/server/actions/mural";

export type ComposerClassmate = { id: string; name: string };

/** Caixa "No que você está pensando?" com foto opcional e modo elogio (para um colega). */
export function PostComposer({
  meId,
  meName,
  meAvatar,
  classmates,
  initialKudosTo = "",
}: {
  meId: string;
  meName: string;
  meAvatar: string | null;
  classmates: ComposerClassmate[];
  initialKudosTo?: string;
}) {
  const [state, action, pending] = useIdempotentAction(createPost);
  const [kudos, setKudos] = useState(Boolean(initialKudosTo));
  const [expanded, setExpanded] = useState(Boolean(initialKudosTo));
  const [round, setRound] = useState(0); // remonta o formulário depois de publicar

  // Depois de publicar: limpa o formulário (ajuste de estado durante a renderização, sem efeito).
  const [seen, setSeen] = useState(state);
  if (state !== seen) {
    setSeen(state);
    if (state.ok) {
      setRound((r) => r + 1);
      setExpanded(false);
      setKudos(false);
    }
  }

  useEffect(() => {
    if (state.ok) toast.success(state.message ?? "Publicado.");
  }, [state]);

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    if (!kudos) formData.delete("kudos_to");
    startTransition(() => action(formData));
  }

  return (
    <form key={round} onSubmit={onSubmit} className="surface squircle flex flex-col gap-3 rounded-3xl p-4">
      <div className="flex gap-3">
        <Avatar name={meName} src={meAvatar} size="md" decorative />
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          {kudos ? (
            <div className="flex items-center gap-2">
              <PartyPopper className="text-primary size-4 shrink-0" aria-hidden />
              <label htmlFor="kudos_to" className="sr-only">
                Elogiar quem
              </label>
              <NativeSelect id="kudos_to" name="kudos_to" defaultValue={initialKudosTo} required className="h-10 flex-1">
                <option value="" disabled>
                  Quem você quer elogiar?
                </option>
                {classmates.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </NativeSelect>
              <Button type="button" size="icon" variant="ghost" aria-label="Cancelar elogio" onClick={() => setKudos(false)}>
                <X aria-hidden />
              </Button>
            </div>
          ) : null}
          <label htmlFor={`body-${round}`} className="sr-only">
            {kudos ? "Elogio" : "Seu post"}
          </label>
          <Textarea
            id={`body-${round}`}
            name="body"
            rows={expanded ? 3 : 1}
            maxLength={1000}
            required
            onFocus={() => setExpanded(true)}
            placeholder={kudos ? "Ex.: Valeu pelo resumo de Anatomia, salvou a prova!" : "Compartilhe algo com a turma"}
            className="min-h-11 resize-none border-0 bg-transparent px-0 text-base shadow-none focus-visible:ring-0"
          />
        </div>
      </div>

      {expanded ? (
        <>
          <PhotoPicker userId={meId} bucket="posts" compact />
          <FormMessage state={state.ok ? {} : state} />
          <div className="flex items-center justify-between gap-2">
            {kudos ? (
              <span />
            ) : (
              <Button type="button" variant="ghost" size="sm" className="text-primary" onClick={() => setKudos(true)}>
                <PartyPopper aria-hidden /> Elogiar um colega
              </Button>
            )}
            <SubmitButton pending={pending} pendingText="Publicando…" variant="brand" size="sm">
              Publicar
            </SubmitButton>
          </div>
        </>
      ) : null}
    </form>
  );
}
