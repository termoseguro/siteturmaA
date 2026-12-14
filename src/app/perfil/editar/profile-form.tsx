"use client";

import { startTransition, useActionState, useEffect, useRef, useState, type ReactNode } from "react";

import { CheckboxField } from "@/components/forms/checkbox-field";
import { CitySelect } from "@/components/forms/city-select";
import { Field } from "@/components/forms/field";
import { FormMessage } from "@/components/forms/form-message";
import { PhoneInput } from "@/components/forms/phone-input";
import { TagInput } from "@/components/forms/tag-input";
import { SubmitButton } from "@/components/forms/submit-button";
import { RelationshipPicker } from "@/components/social/relationship-picker";
import { AvatarUpload } from "@/components/students/avatar-upload";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { BRIDGE_CITY } from "@/lib/cities";
import { initialActionState } from "@/lib/forms";
import type { PhoneCountry } from "@/lib/phone-countries";
import type { MyPracticalGroup } from "@/lib/practical-groups";
import { isRelationshipStatus, type RelationshipStatus, type RelationshipVisibility } from "@/lib/relationship";
import { LANGUAGES, LANGUAGE_LABEL, TAG_LIMITS } from "@/lib/social";
import { cn } from "@/lib/utils";
import { updateMyProfile } from "@/server/actions/profile";

type Defaults = {
  fullName: string;
  displayName: string;
  phoneCountry: PhoneCountry;
  phone: string;
  city: string;
  carpool: boolean;
  isTutor: boolean;
  hideContact: boolean;
  bio: string;
  instagram: string;
  hometown: string;
  languages: string[];
  canHelp: string[];
  needsHelp: string[];
  interests: string[];
  relationshipStatus: string;
  relationshipVisibility: RelationshipVisibility;
};

const HELP_SUGGESTIONS = ["Anatomia", "Espanhol", "Português", "Resumos", "Excel", "Inglês"];
const INTEREST_SUGGESTIONS = ["Futebol", "Academia", "Música", "Séries", "Games", "Tereré"];

export function ProfileForm({
  userId,
  avatarUrl,
  practical,
  defaults,
}: {
  userId: string;
  avatarUrl: string | null;
  practical: MyPracticalGroup;
  defaults: Defaults;
}) {
  const [state, action, isPending] = useActionState(updateMyProfile, initialActionState);
  const formRef = useRef<HTMLFormElement>(null);
  const [city, setCity] = useState(defaults.city);
  const [caption, setCaption] = useState(defaults.displayName || defaults.fullName);
  const err = state.fieldErrors ?? {};
  const [rel, setRel] = useState<{ status: RelationshipStatus | ""; visibility: RelationshipVisibility }>({
    status: isRelationshipStatus(defaults.relationshipStatus) ? defaults.relationshipStatus : "",
    visibility: defaults.relationshipVisibility,
  });

  /** Envia sem deixar o React limpar o formulário: num erro, o que foi digitado continua lá. */
  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isPending) return;
    const fd = new FormData(e.currentTarget);
    startTransition(() => action(fd));
  }

  function onFormChange(e: React.FormEvent<HTMLFormElement>) {
    const fd = new FormData(e.currentTarget);
    const v = (k: string) => String(fd.get(k) ?? "").trim();
    setCaption(v("display_name") || v("full_name"));
  }

  // Depois de um erro, leva a pessoa até o primeiro campo com problema.
  useEffect(() => {
    if (!state.fieldErrors) return;
    const first = formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
    if (!first) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    first.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
    first.focus({ preventScroll: true });
  }, [state]);

  return (
    <form ref={formRef} action={action} onSubmit={onSubmit} onChange={onFormChange} className="flex flex-col gap-6" noValidate>
      <div className="flex justify-center pb-1">
        <AvatarUpload userId={userId} initialUrl={avatarUrl} initialSource="current" caption={caption} />
      </div>

      <Group title="Quem é você">
        <Field id="full_name" label="Nome completo" error={err.full_name}>
          <Input id="full_name" name="full_name" defaultValue={defaults.fullName} autoComplete="name" required />
        </Field>
        <Field id="display_name" label="Como a turma te chama" optional hint="Aparece no carômetro e no início." error={err.display_name}>
          <Input id="display_name" name="display_name" defaultValue={defaults.displayName} autoComplete="nickname" placeholder="Ex.: Rafa" />
        </Field>
        <CheckboxField
          id="is_tutor"
          name="is_tutor"
          defaultChecked={defaults.isTutor}
          label="Sou monitor(a) de alguma matéria"
          description="Seu perfil ganha um selo e a turma sabe a quem pedir ajuda."
        />
      </Group>

      {practical.enrolled && practical.groups.length > 0 ? (
        <Group title="Na faculdade">
          {practical.current ? (
            <div className="flex flex-col gap-1">
              <p className="text-foreground/90 text-sm font-semibold">Grupo prático</p>
              <p className="text-[0.95rem] font-semibold">{practical.current.name}</p>
              <p className="text-muted-foreground text-[0.8rem] text-pretty">
                Para trocar de grupo, fale com a representação (os avisos do WhatsApp vão por grupo).
              </p>
            </div>
          ) : (
            <Field
              id="practical_group_id"
              label="Grupo prático"
              hint="Os grupos já saíram. Escolha o seu para receber os avisos certos. Depois, só a representação troca."
              error={err.practical_group_id}
            >
              <NativeSelect id="practical_group_id" name="practical_group_id" defaultValue="" className="h-11">
                <option value="">Ainda não sei</option>
                {practical.groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </NativeSelect>
            </Field>
          )}
        </Group>
      ) : null}

      <Group title="Sobre você">
        <Field id="bio" label="Uma frase sobre você" optional error={err.bio} hint="Até 280 caracteres. Aparece no seu perfil do carômetro.">
          <Textarea id="bio" name="bio" defaultValue={defaults.bio} rows={3} maxLength={280} placeholder="Ex.: De Encarnación, apaixonado por cirurgia e tereré gelado." />
        </Field>
        <Field id="can_help" label="Posso ajudar com" optional hint="Matérias, idiomas, habilidades. Enter para adicionar." >
          <TagInput id="can_help" name="can_help" defaultValue={defaults.canHelp} limit={TAG_LIMITS.can_help} placeholder="Ex.: Anatomia" suggestions={HELP_SUGGESTIONS} />
        </Field>
        <Field id="needs_help" label="Preciso de ajuda com" optional hint="Só colegas aprovados veem.">
          <TagInput id="needs_help" name="needs_help" defaultValue={defaults.needsHelp} limit={TAG_LIMITS.needs_help} placeholder="Ex.: Bioquímica" />
        </Field>
        <Field id="interests" label="Hobbies e interesses" optional>
          <TagInput id="interests" name="interests" defaultValue={defaults.interests} limit={TAG_LIMITS.interests} placeholder="Ex.: Vôlei" suggestions={INTEREST_SUGGESTIONS} />
        </Field>
        <fieldset className="flex flex-col gap-2">
          <legend className="text-foreground/90 mb-2 text-sm font-semibold">Idiomas que fala</legend>
          <div className="flex flex-wrap gap-2">
            {LANGUAGES.map((l) => (
              <label
                key={l}
                className="has-[:checked]:border-primary/50 has-[:checked]:bg-primary/8 has-[:checked]:text-primary has-[:focus-visible]:ring-ring/40 text-muted-foreground inline-flex h-10 cursor-pointer items-center rounded-full border px-3.5 text-sm font-semibold transition-colors has-[:focus-visible]:ring-[3px]"
              >
                <input type="checkbox" name="languages" value={l} defaultChecked={defaults.languages.includes(l)} className="sr-only" />
                {LANGUAGE_LABEL[l]}
              </label>
            ))}
          </div>
        </fieldset>
        <Field id="hometown" label="De onde você é" optional error={err.hometown} hint="Cidade e país onde nasceu ou cresceu.">
          <Input id="hometown" name="hometown" defaultValue={defaults.hometown} maxLength={60} placeholder="Ex.: Cascavel, PR" />
        </Field>
        <Field id="instagram" label="Instagram" optional error={err.instagram}>
          <Input id="instagram" name="instagram" defaultValue={defaults.instagram} autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="@seu.usuario" />
        </Field>
      </Group>

      <Group title="Relacionamento">
        <RelationshipPicker
          idPrefix="rel"
          status={rel.status}
          visibility={rel.visibility}
          onChange={(status, visibility) => setRel({ status, visibility })}
          names={{ status: "relationship_status", visibility: "relationship_visibility" }}
        />
      </Group>

      <Group title="Contato">
        <Field id="phone" label="WhatsApp" hint="Escolha o país e digite o número com DDD." error={err.phone}>
          <PhoneInput id="phone" defaultCountry={defaults.phoneCountry} defaultValue={defaults.phone} />
        </Field>
        <CheckboxField
          id="hide_contact"
          name="hide_contact"
          defaultChecked={defaults.hideContact}
          label="Esconder meu telefone e e-mail dos colegas"
          description="O delegado continua vendo."
        />
      </Group>

      <Group title="Onde mora">
        <Field id="city" label="Cidade" error={err.city}>
          <CitySelect id="city" value={city} onChange={(e) => setCity(e.target.value)} required />
        </Field>
        {/* Carona só para quem atravessa a ponte */}
        <div
          inert={city !== BRIDGE_CITY}
          className={cn(
            "-mt-5 grid transition-[grid-template-rows,opacity,margin] duration-300 ease-(--ease-out-soft) motion-reduce:transition-none",
            city === BRIDGE_CITY ? "mt-0 grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
          )}
        >
          <div className="overflow-hidden">
            <CheckboxField
              id="carpool"
              name="carpool"
              defaultChecked={defaults.carpool}
              label="Quero dividir carona para atravessar a ponte"
              description="Quem também marcou aparece para vocês combinarem."
            />
          </div>
        </div>
      </Group>

      <div className="glass sticky bottom-0 z-10 -mx-5 flex flex-col gap-3 px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <FormMessage state={state} />
        <SubmitButton size="lg" className="h-14 w-full text-base" pending={isPending} pendingText="Salvando...">
          Salvar alterações
        </SubmitButton>
      </div>
    </form>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  const id = `grupo-${title.toLowerCase().replace(/\s+/g, "-")}`;
  return (
    <section aria-labelledby={id} className="flex flex-col gap-2">
      <h2 id={id} className="text-muted-foreground px-4 text-sm font-semibold">
        {title}
      </h2>
      <div className="surface squircle flex flex-col gap-5 rounded-2xl p-5">{children}</div>
    </section>
  );
}
