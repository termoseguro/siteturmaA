"use client";

import { startTransition, useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, Trash2 } from "lucide-react";

import { useIdempotentAction } from "@/components/admin/use-idempotent-action";
import { CheckboxField } from "@/components/forms/checkbox-field";
import { Field } from "@/components/forms/field";
import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/lib/toast";
import { deleteAlbum, saveAlbum } from "@/server/actions/photos";

export type EditableAlbum = {
  id: string;
  title: string;
  description: string | null;
  event_date: string;
  location: string | null;
  accepts_uploads: boolean;
};

const todayISO = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());

/** Criar (sem `album`) ou editar um álbum. Só a representação vê. */
export function AlbumForm({ album, semesterId, onDone }: { album?: EditableAlbum; semesterId?: string | null; onDone?: () => void }) {
  const [state, action, pending] = useIdempotentAction(saveAlbum);
  const [formKey, setFormKey] = useState(0);
  const err = state.fieldErrors ?? {};
  const prefix = album?.id ?? "novo-album";

  const [seen, setSeen] = useState(state);
  if (seen !== state) {
    setSeen(state);
    if (state.ok && !album) setFormKey((k) => k + 1);
  }
  const handled = useRef(state);
  useEffect(() => {
    if (!state.ok || handled.current === state) return;
    handled.current = state;
    toast.success(state.message ?? "Salvo.");
    onDone?.();
  }, [state, onDone]);

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(() => action(formData));
  }

  return (
    <form key={formKey} onSubmit={onSubmit} className="flex flex-col gap-4">
      {album ? <input type="hidden" name="id" value={album.id} /> : null}
      <input type="hidden" name="semester_id" value={semesterId ?? ""} />
      <Field id={`${prefix}-title`} label="Nome do álbum" error={err.title}>
        <Input
          id={`${prefix}-title`}
          name="title"
          defaultValue={album?.title}
          maxLength={120}
          required
          placeholder="Ex.: Calourada 2026, Jaleco branco"
        />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id={`${prefix}-date`} label="Data" error={err.event_date}>
          <Input id={`${prefix}-date`} name="event_date" type="date" defaultValue={album?.event_date ?? todayISO()} required />
        </Field>
        <Field id={`${prefix}-location`} label="Local" optional error={err.location}>
          <Input id={`${prefix}-location`} name="location" defaultValue={album?.location ?? ""} maxLength={200} placeholder="Ex.: Auditório da UCP" />
        </Field>
      </div>
      <Field id={`${prefix}-description`} label="Descrição" optional error={err.description}>
        <Textarea
          id={`${prefix}-description`}
          name="description"
          rows={3}
          maxLength={2000}
          defaultValue={album?.description ?? ""}
          placeholder="Conte o que rolou nesse dia"
        />
      </Field>
      <CheckboxField
        id={`${prefix}-uploads`}
        name="accepts_uploads"
        label="A turma pode enviar fotos"
        description="As fotos dos alunos só aparecem depois que a representação aprova."
        defaultChecked={album?.accepts_uploads ?? true}
      />
      <FormMessage state={state.ok ? {} : state} />
      <SubmitButton pending={pending} pendingText="Salvando…" variant={album ? "default" : "brand"} className="self-start">
        {album ? "Salvar álbum" : "Criar álbum"}
      </SubmitButton>
    </form>
  );
}

/** Botão "Novo álbum" que abre o formulário. */
export function NewAlbum({ semesterId }: { semesterId?: string | null }) {
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <Button variant="outline" className="self-start" onClick={() => setOpen(true)}>
        <Plus aria-hidden /> Novo álbum
      </Button>
    );
  }
  return (
    <div className="surface squircle flex flex-col gap-4 rounded-3xl p-5">
      <div className="flex items-start justify-between gap-2">
        <h2 className="text-lg font-bold tracking-[-0.02em]">Novo álbum</h2>
        <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(false)}>
          Fechar
        </Button>
      </div>
      <AlbumForm semesterId={semesterId} onDone={() => setOpen(false)} />
    </div>
  );
}

/** Editar e excluir o álbum (representação), na página do álbum. */
export function AlbumStaffActions({ album, backHref }: { album: EditableAlbum; backHref: string }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [pending, setPending] = useState(false);

  async function remove() {
    setPending(true);
    const res = await deleteAlbum(album.id);
    setPending(false);
    if (res.ok) {
      toast.success(res.message ?? "Álbum excluído.");
      router.push(backHref);
    } else toast.error(res.message ?? "Não deu certo.");
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="-ml-3 flex flex-wrap gap-1">
        <Button size="sm" variant="ghost" onClick={() => setEditing((v) => !v)}>
          <Pencil aria-hidden /> {editing ? "Fechar edição" : "Editar álbum"}
        </Button>
        {confirm ? (
          <span className="inline-flex gap-1">
            <Button size="sm" variant="destructive" disabled={pending} onClick={remove}>
              <Trash2 aria-hidden /> Excluir álbum e todas as fotos
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setConfirm(false)}>
              Voltar
            </Button>
          </span>
        ) : (
          <Button size="sm" variant="ghost" className="text-destructive" onClick={() => setConfirm(true)}>
            <Trash2 aria-hidden /> Excluir
          </Button>
        )}
      </div>
      {editing ? (
        <div className="surface squircle rounded-3xl p-5">
          <AlbumForm album={album} onDone={() => setEditing(false)} />
        </div>
      ) : null}
    </div>
  );
}
