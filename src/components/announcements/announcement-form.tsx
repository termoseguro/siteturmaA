"use client";

import { useActionState, useEffect, useRef, useState, useTransition, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { BadgeCheck, Mail, MessageCircle, Pin, TriangleAlert, Users, UsersRound } from "lucide-react";

import { Field } from "@/components/forms/field";
import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { saveAnnouncement, type AnnouncementActionState } from "@/server/actions/announcements";

export type AnnouncementFormValues = {
  id: string;
  semester_id: string;
  title: string;
  body: string;
  audience: "all" | "groups";
  group_ids: string[];
  is_urgent: boolean;
  is_official: boolean;
  pinned: boolean;
  send_whatsapp: boolean;
  status: "draft" | "published" | "archived";
};

export type WhatsAppGroupOption = { name: string; kind: "general" | "practical"; practical_group_id: string | null };

const BODY_MAX = 6000;

/**
 * Formulário do aviso (criar e editar). Envia por onSubmit + transição em vez de
 * <form action>, para o React não limpar os campos quando a validação falha.
 */
export function AnnouncementForm({
  initial,
  isNew,
  groups,
  whatsappGroups,
  alreadyDelivered,
}: {
  initial: AnnouncementFormValues;
  isNew: boolean;
  groups: { id: string; name: string }[];
  whatsappGroups: WhatsAppGroupOption[];
  /** Quantos grupos de WhatsApp já receberam (ou estão na fila com) este aviso. */
  alreadyDelivered: number;
}) {
  const router = useRouter();
  const [state, dispatch] = useActionState<AnnouncementActionState, FormData>(saveAnnouncement, {});
  const [pending, startTransition] = useTransition();
  const [audience, setAudience] = useState(initial.audience);
  const [selected, setSelected] = useState<string[]>(initial.group_ids);
  const [urgent, setUrgent] = useState(initial.is_urgent);
  const [official, setOfficial] = useState(initial.is_official);
  const [sendWhatsApp, setSendWhatsApp] = useState(initial.send_whatsapp);
  const [bodyLength, setBodyLength] = useState(initial.body.length);
  const handled = useRef<AnnouncementActionState | null>(null);

  useEffect(() => {
    if (handled.current === state || !state.message) return;
    handled.current = state;
    if (!state.ok) {
      toast.error(state.message);
      return;
    }
    toast.success(state.status === "published" ? "Pronto!" : "Salvo", { description: state.message });
    if (isNew && state.id) router.replace(`/admin/avisos/${state.id}`);
  }, [state, isNew, router]);

  const err = state.fieldErrors ?? {};
  const isPublished = initial.status === "published";

  // Prévia dos destinos no WhatsApp (mesma regra do servidor).
  const general = whatsappGroups.filter((g) => g.kind === "general");
  const targets =
    audience === "all"
      ? general.map((g) => g.name)
      : whatsappGroups
          .filter((g) => g.kind === "practical" && g.practical_group_id && selected.includes(g.practical_group_id))
          .map((g) => g.name);
  const missing =
    audience === "groups"
      ? groups.filter(
          (g) => selected.includes(g.id) && !whatsappGroups.some((w) => w.practical_group_id === g.id),
        )
      : [];

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLElement | null;
    const formData = new FormData(e.currentTarget, submitter);
    startTransition(() => dispatch(formData));
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-6" noValidate>
      <input type="hidden" name="id" value={initial.id} />
      <input type="hidden" name="semester_id" value={initial.semester_id} />

      <Field id="title" label="Título" error={err.title}>
        <Input
          id="title"
          name="title"
          defaultValue={initial.title}
          placeholder="Ex.: Prova de Anatomia mudou de sala"
          maxLength={140}
          required
          autoFocus={isNew}
        />
      </Field>

      <Field
        id="body"
        label="Texto do aviso"
        error={err.body}
        hint={
          <span className="flex justify-between gap-3">
            <span>Texto simples. Pule uma linha para separar parágrafos; links viram clicáveis.</span>
            <span data-numeric className={cn("shrink-0", bodyLength > BODY_MAX && "text-destructive font-semibold")}>
              {bodyLength}/{BODY_MAX}
            </span>
          </span>
        }
      >
        <Textarea
          id="body"
          name="body"
          defaultValue={initial.body}
          rows={8}
          onChange={(e) => setBodyLength(e.target.value.length)}
          placeholder="Escreva o recado como mandaria no grupo da turma."
          className="min-h-44 leading-relaxed"
          required
        />
      </Field>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-2 text-sm font-semibold">Para quem</legend>
        <div className="bg-muted grid grid-cols-2 gap-1 rounded-xl p-1">
          {(
            [
              { value: "all", label: "Turma toda", icon: <UsersRound aria-hidden /> },
              { value: "groups", label: "Grupos práticos", icon: <Users aria-hidden /> },
            ] as const
          ).map((o) => (
            <label
              key={o.value}
              className={cn(
                "flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg text-sm font-semibold transition-[background-color,color,box-shadow] duration-200 [&_svg]:size-4",
                "has-[:focus-visible]:ring-ring/40 has-[:focus-visible]:ring-[3px]",
                audience === o.value ? "bg-card text-foreground shadow-card" : "text-muted-foreground hover:text-foreground",
              )}
            >
              <input
                type="radio"
                name="audience"
                value={o.value}
                checked={audience === o.value}
                onChange={() => setAudience(o.value)}
                className="sr-only"
              />
              {o.icon}
              {o.label}
            </label>
          ))}
        </div>

        {audience === "groups" ? (
          groups.length ? (
            <div className="flex flex-col gap-1.5">
              <div role="group" aria-label="Grupos práticos" className="flex flex-wrap gap-2">
                {groups.map((g) => {
                  const on = selected.includes(g.id);
                  return (
                    <label
                      key={g.id}
                      className={cn(
                        "inline-flex min-h-11 cursor-pointer items-center rounded-full border px-4 text-sm font-semibold transition-[background-color,color,border-color] duration-200",
                        "has-[:focus-visible]:ring-ring/40 has-[:focus-visible]:ring-[3px]",
                        on ? "bg-primary text-primary-foreground border-primary" : "bg-card hover:bg-accent",
                      )}
                    >
                      <input
                        type="checkbox"
                        name="group_ids"
                        value={g.id}
                        checked={on}
                        onChange={() =>
                          setSelected((cur) => (on ? cur.filter((id) => id !== g.id) : [...cur, g.id]))
                        }
                        className="sr-only"
                      />
                      {g.name}
                    </label>
                  );
                })}
              </div>
              {err.group_ids ? <p className="text-destructive text-xs font-medium">{err.group_ids}</p> : null}
            </div>
          ) : (
            <p className="text-muted-foreground text-sm">
              Este semestre ainda não tem grupos práticos. Crie em Semestres e grupos.
            </p>
          )
        ) : null}
      </fieldset>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-semibold">Destaque</legend>
        <ToggleRow
          name="is_urgent"
          checked={urgent}
          onChange={setUrgent}
          icon={<TriangleAlert aria-hidden />}
          tone="danger"
          label="Urgente"
          description="Fica em vermelho no portal e fura a fila do WhatsApp."
        />
        <ToggleRow
          name="is_official"
          checked={official}
          onChange={setOfficial}
          icon={<BadgeCheck aria-hidden />}
          label="Oficial"
          description="Comunicado da coordenação ou da faculdade."
        />
        <ToggleRow
          name="pinned"
          defaultChecked={initial.pinned}
          icon={<Pin aria-hidden />}
          label="Fixar no topo"
          description="Aparece antes dos outros na lista de avisos."
        />
        {urgent || official ? (
          <p className="text-muted-foreground flex items-start gap-2 px-1 pt-1 text-xs text-pretty">
            <Mail className="mt-px size-3.5 shrink-0" aria-hidden />
            O e-mail automático para avisos urgentes e oficiais ainda não está ligado. Por enquanto, vai só pelo portal
            e pelo WhatsApp.
          </p>
        ) : null}
      </fieldset>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-semibold">WhatsApp</legend>
        <ToggleRow
          name="send_whatsapp"
          checked={sendWhatsApp}
          onChange={setSendWhatsApp}
          icon={<MessageCircle aria-hidden />}
          tone="success"
          label="Enviar no WhatsApp ao publicar"
          description="Entra na fila do bot, que manda no ritmo seguro (sem disparo em massa)."
        />
        {sendWhatsApp ? (
          <WhatsAppPreview
            hasAnyGroup={whatsappGroups.length > 0}
            targets={targets}
            missing={missing.map((g) => g.name)}
            audience={audience}
            alreadyDelivered={alreadyDelivered}
          />
        ) : null}
      </fieldset>

      <div className="flex flex-col gap-3 border-t pt-5">
        <FormMessage state={state} />
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          {isPublished ? (
            <SubmitButton name="intent" value="save" pending={pending} pendingText="Salvando…" size="lg">
              Salvar alterações
            </SubmitButton>
          ) : (
            <>
              <SubmitButton
                name="intent"
                value={initial.status === "archived" ? "save" : "draft"}
                variant="outline"
                size="lg"
                pending={pending}
              >
                {initial.status === "archived" ? "Salvar" : "Salvar rascunho"}
              </SubmitButton>
              <SubmitButton name="intent" value="publish" variant="brand" size="lg" pending={pending} pendingText="Publicando…">
                Publicar
              </SubmitButton>
            </>
          )}
        </div>
      </div>
    </form>
  );
}

function ToggleRow({
  name,
  label,
  description,
  icon,
  tone = "primary",
  checked,
  defaultChecked,
  onChange,
}: {
  name: string;
  label: string;
  description: string;
  icon: ReactNode;
  tone?: "primary" | "danger" | "success";
  checked?: boolean;
  defaultChecked?: boolean;
  onChange?: (value: boolean) => void;
}) {
  const id = `toggle-${name}`;
  return (
    <div className="flex min-h-14 items-center gap-3 rounded-xl border px-3.5 py-2.5 transition-colors has-[:checked]:border-primary/40 has-[:checked]:bg-primary/5">
      <span
        className={cn(
          "grid size-9 shrink-0 place-items-center rounded-full [&_svg]:size-[1.05rem]",
          tone === "danger" && "bg-destructive/12 text-destructive",
          tone === "success" && "bg-success/12 text-success",
          tone === "primary" && "bg-primary/10 text-primary",
        )}
      >
        {icon}
      </span>
      <Label htmlFor={id} className="flex min-w-0 flex-1 cursor-pointer flex-col items-start gap-0.5">
        <span className="leading-snug">{label}</span>
        <span className="text-muted-foreground text-xs leading-snug font-normal text-pretty">{description}</span>
      </Label>
      {/* Interruptor: checkbox nativo com aparência de switch (role="switch"). */}
      <input
        id={id}
        type="checkbox"
        role="switch"
        name={name}
        {...(onChange ? { checked, onChange: (e) => onChange(e.target.checked) } : { defaultChecked })}
        className={cn(
          "relative h-7 w-12 shrink-0 cursor-pointer appearance-none rounded-full bg-foreground/15 transition-colors duration-200",
          "before:absolute before:top-0.5 before:left-0.5 before:size-6 before:rounded-full before:bg-white before:shadow-card before:transition-transform before:duration-200 before:ease-(--ease-out-soft)",
          "checked:bg-primary checked:before:translate-x-5",
          "focus-visible:ring-ring/40 outline-none focus-visible:ring-[3px] motion-reduce:transition-none motion-reduce:before:transition-none",
        )}
      />
    </div>
  );
}

function WhatsAppPreview({
  hasAnyGroup,
  targets,
  missing,
  audience,
  alreadyDelivered,
}: {
  hasAnyGroup: boolean;
  targets: string[];
  missing: string[];
  audience: "all" | "groups";
  alreadyDelivered: number;
}) {
  if (!hasAnyGroup) {
    return (
      <p role="status" className="bg-warning/12 text-warning flex items-start gap-2.5 rounded-xl px-3.5 py-3 text-sm text-pretty">
        <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
        <span>
          Nenhum grupo de WhatsApp cadastrado neste semestre. O aviso sai só no portal até os grupos serem vinculados ao
          bot.
        </span>
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-2 px-1 text-sm">
      {targets.length ? (
        <p className="text-muted-foreground text-pretty">
          Vai para: <span className="text-foreground font-semibold">{targets.join(", ")}</span>
        </p>
      ) : audience === "all" ? (
        <p className="text-warning text-pretty">Nenhum grupo geral da turma cadastrado; não vai para o WhatsApp.</p>
      ) : (
        <p className="text-muted-foreground">Escolha os grupos práticos para ver os destinos.</p>
      )}
      {missing.length ? (
        <p className="text-warning text-pretty">
          Sem grupo de WhatsApp: {missing.join(", ")}. Esses não recebem pelo WhatsApp.
        </p>
      ) : null}
      {alreadyDelivered > 0 ? (
        <p className="text-muted-foreground text-pretty">
          Já foi para {alreadyDelivered} {alreadyDelivered === 1 ? "grupo" : "grupos"}. Salvar de novo não repete a
          mensagem; só grupos novos recebem.
        </p>
      ) : null}
    </div>
  );
}
