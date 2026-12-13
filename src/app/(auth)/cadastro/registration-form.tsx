"use client";

import { useActionState, useEffect, useRef, useState, startTransition, type ReactNode } from "react";
import { Camera, Check, Handshake, MapPin, Phone, UserRound, type LucideIcon } from "lucide-react";

import { CheckboxField } from "@/components/forms/checkbox-field";
import { CitySelect } from "@/components/forms/city-select";
import { Field } from "@/components/forms/field";
import { FormMessage } from "@/components/forms/form-message";
import { PhoneInput } from "@/components/forms/phone-input";
import { SubmitButton } from "@/components/forms/submit-button";
import { AvatarUpload } from "@/components/students/avatar-upload";
import { Input } from "@/components/ui/input";
import { BRIDGE_CITY } from "@/lib/cities";
import { initialActionState } from "@/lib/forms";
import { cn } from "@/lib/utils";
import { completeRegistration } from "@/server/actions/onboarding";

type Parts = { foto: boolean; quem: boolean; contato: boolean; mora: boolean; combinados: boolean };

const TOTAL_PARTS = 5;

/** Frase do indicador de progresso, conforme quantas partes já estão prontas. */
function progressText(done: number) {
  if (done === 0) return "Vamos começar pela foto";
  if (done === TOTAL_PARTS) return "Tudo pronto! É só enviar.";
  if (done === TOTAL_PARTS - 1) return "Falta pouquinho";
  return "Seu perfil está tomando forma";
}

/** Nome embaixo da foto: o apelido, ou o primeiro nome. */
function captionFrom(fullName: string, displayName: string) {
  return displayName.trim() || fullName.trim().split(/\s+/)[0] || "";
}

export function RegistrationForm({
  userId,
  defaultName,
  googleAvatarUrl,
}: {
  userId: string;
  defaultName: string;
  googleAvatarUrl: string | null;
}) {
  const [state, action, isPending] = useActionState(completeRegistration, initialActionState);
  const formRef = useRef<HTMLFormElement>(null);
  const [city, setCity] = useState("");
  const [caption, setCaption] = useState(() => captionFrom(defaultName, ""));
  const [parts, setParts] = useState<Parts>({
    foto: Boolean(googleAvatarUrl),
    quem: false,
    contato: false,
    mora: false,
    combinados: false,
  });
  const err = state.fieldErrors ?? {};
  const doneCount = Object.values(parts).filter(Boolean).length;

  /** Relê o formulário a cada mudança: atualiza a legenda e o progresso. */
  function onFormChange(e: React.FormEvent<HTMLFormElement>) {
    const fd = new FormData(e.currentTarget);
    const v = (k: string) => String(fd.get(k) ?? "").trim();
    setCaption(captionFrom(v("full_name"), v("display_name")));
    setParts((p) => ({
      ...p,
      quem: v("full_name").length >= 3 && v("birth_date") !== "",
      contato: v("phone").replace(/\D/g, "").length >= 6,
      mora: v("city") !== "",
      combinados: fd.get("consent") === "on",
    }));
  }

  /**
   * Envia por conta própria (em vez de deixar o React enviar e limpar o formulário):
   * se o servidor devolver erro, tudo o que a pessoa digitou continua lá.
   */
  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isPending) return; // evita envio duplo
    const fd = new FormData(e.currentTarget);
    startTransition(() => action(fd));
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
    <form
      ref={formRef}
      action={action}
      onSubmit={onSubmit}
      onChange={onFormChange}
      className="flex flex-col gap-6"
      noValidate
    >
      {/* Progresso em 5 partes, grudado no topo enquanto rola */}
      <div className="glass sticky top-0 z-10 -mx-5 px-5 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3">
        <div className="mb-2 flex items-baseline justify-between gap-3 text-[0.8rem]">
          <span className="text-foreground font-semibold" aria-live="polite">
            {progressText(doneCount)}
          </span>
          <span className="text-muted-foreground tabular-nums">
            {doneCount} de {TOTAL_PARTS}
          </span>
        </div>
        <div
          role="progressbar"
          aria-label="Progresso do cadastro"
          aria-valuemin={0}
          aria-valuemax={TOTAL_PARTS}
          aria-valuenow={doneCount}
          className="grid grid-cols-5 gap-1.5"
        >
          {Object.values(parts).map((done, i) => (
            <span
              key={i}
              aria-hidden
              className={cn(
                "h-1.5 rounded-full transition-colors duration-300 motion-reduce:transition-none",
                done ? "bg-primary" : "bg-muted-foreground/20",
              )}
            />
          ))}
        </div>
      </div>

      <Section id="foto" icon={Camera} title="Sua foto" description="É ela que a turma vai ver no carômetro." done={parts.foto}>
        <AvatarUpload
          userId={userId}
          initialUrl={googleAvatarUrl}
          caption={caption}
          onPhotoChange={(has) => setParts((p) => ({ ...p, foto: has }))}
        />
      </Section>

      <Section id="quem" icon={UserRound} title="Quem é você" description="Do jeito que você quer aparecer para a turma." done={parts.quem}>
        <Field id="full_name" label="Nome completo" error={err.full_name}>
          <Input id="full_name" name="full_name" defaultValue={defaultName} autoComplete="name" required className="h-11" />
        </Field>

        <Field id="display_name" label="Como a turma te chama" optional hint="Aparece embaixo da sua foto." error={err.display_name}>
          <Input id="display_name" name="display_name" autoComplete="nickname" placeholder="Ex.: Rafa" className="h-11" />
        </Field>

        <Field
          id="birth_date"
          label="Data de nascimento"
          hint="A turma vê só o dia e o mês, pra ninguém esquecer do seu bolo."
          error={err.birth_date}
        >
          <Input id="birth_date" name="birth_date" type="date" autoComplete="bday" required className="h-11 tabular-nums" />
        </Field>

        <CheckboxField
          id="is_tutor"
          name="is_tutor"
          label="Sou monitor(a) de alguma matéria"
          description="Seu perfil ganha um selo e a turma sabe a quem pedir ajuda."
        />
      </Section>

      <Section id="contato" icon={Phone} title="Contato" description="Para receber os avisos e conversar com o bot da turma." done={parts.contato}>
        <Field id="phone" label="WhatsApp" hint="Escolha o país e digite o número com DDD." error={err.phone}>
          <PhoneInput id="phone" />
        </Field>

        <CheckboxField
          id="hide_contact"
          name="hide_contact"
          label="Esconder meu telefone e e-mail dos colegas"
          description="A representação continua vendo. Dá para mudar depois."
        />
      </Section>

      <Section id="mora" icon={MapPin} title="Onde mora" description="Ajuda a organizar caronas e avisos de trânsito na Ponte da Amizade." done={parts.mora}>
        <Field id="city" label="Cidade" error={err.city}>
          <CitySelect id="city" value={city} onChange={(e) => setCity(e.target.value)} required className="h-11" />
        </Field>

        {/* Carona aparece com transição suave só para quem atravessa a ponte */}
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
              label="Quero dividir carona para atravessar a ponte"
              description="Depois mostramos quem também marcou, para vocês combinarem."
            />
          </div>
        </div>
      </Section>

      <Section id="combinados" icon={Handshake} title="Combinados" description="O último passo, prometo." done={parts.combinados}>
        <Field
          id="invite_code"
          label="Código de convite"
          optional
          hint="Se a representação te passou um código, seu acesso é liberado na hora."
          error={err.invite_code}
        >
          <Input
            id="invite_code"
            name="invite_code"
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
            className="h-11 font-semibold uppercase tabular-nums placeholder:normal-case"
          />
        </Field>

        <CheckboxField
          id="consent"
          name="consent"
          required
          emphasis
          error={err.consent}
          label="Autorizo o uso dos meus dados para a organização da turma"
          description="Avisos, carômetro, aniversários e bot. Telefone, e-mail e data de nascimento nunca são enviados para serviços de IA. Posso pedir a exclusão a qualquer momento."
        />
      </Section>

      {/* Botão grudado no rodapé, acima da barra de gestos do celular */}
      <div className="glass sticky bottom-0 z-10 -mx-5 flex flex-col gap-3 px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <FormMessage state={state} />
        <SubmitButton variant="brand" size="lg" className="h-14 w-full text-base" pending={isPending} pendingText="Enviando seu cadastro...">
          Enviar cadastro
        </SubmitButton>
      </div>
    </form>
  );
}

function Section({
  id,
  icon: Icon,
  title,
  description,
  done,
  children,
}: {
  id: string;
  icon: LucideIcon;
  title: string;
  description: string;
  done: boolean;
  children: ReactNode;
}) {
  const headingId = `secao-${id}`;
  return (
    <section aria-labelledby={headingId} className="surface squircle flex scroll-mt-24 flex-col gap-5 rounded-2xl p-5">
      <header className="flex items-start gap-3">
        {/* Ícone da parte; vira um check quando ela fica pronta. */}
        <span
          className={cn(
            "squircle relative grid size-10 shrink-0 place-items-center rounded-xl transition-colors duration-300 motion-reduce:transition-none",
            done ? "bg-primary text-primary-foreground" : "bg-secondary text-primary",
          )}
        >
          <Icon
            className={cn("absolute size-5 transition-[opacity,scale] duration-300 motion-reduce:transition-none", done ? "scale-50 opacity-0" : "opacity-100")}
            aria-hidden
          />
          <Check
            className={cn("absolute size-5 transition-[opacity,scale] duration-300 motion-reduce:transition-none", done ? "opacity-100" : "scale-50 opacity-0")}
            strokeWidth={2.6}
            aria-hidden
          />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h2 id={headingId} className="text-lg leading-tight font-bold tracking-[-0.02em] text-balance">
            {title}
            <span className="sr-only">{done ? " (pronto)" : ""}</span>
          </h2>
          <p className="text-muted-foreground text-sm text-pretty">{description}</p>
        </div>
      </header>
      {children}
    </section>
  );
}
