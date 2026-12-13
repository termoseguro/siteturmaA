"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { Cake, Car, GraduationCap, Lock, Mail, MapPin, MessageCircle, PartyPopper, Phone, UserRound, Users, X } from "lucide-react";

import { SocialDetails } from "@/components/social/social-details";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useSheetDrag } from "@/components/ui/use-sheet-drag";
import type { Classmate } from "./types";

/**
 * Ficha do colega. Usa <dialog> nativo (foco preso, Esc e "voltar" do sistema de graça):
 * no celular é uma folha que sobe de baixo; em telas largas, um cartão centralizado.
 * A animação é só por transição e some com prefers-reduced-motion.
 */
export function PersonSheet({ person, onClose }: { person: Classmate | null; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  // Mantém o último colega na tela enquanto a folha desce (animação de saída).
  const [shown, setShown] = useState<Classmate | null>(person);
  if (person && person !== shown) setShown(person);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (person && !dialog.open) dialog.showModal();
    if (!person && dialog.open) dialog.close();
  }, [person]);

  // Arrastar a alça para baixo fecha a folha (só no celular).
  const sheetDrag = useSheetDrag({ onDismiss: () => ref.current?.close() });

  const p = shown;

  return (
    <dialog
      ref={ref}
      aria-labelledby="colega-nome"
      onClose={() => {
        sheetDrag.reset();
        onClose();
      }}
      style={sheetDrag.style}
      onClick={(e) => {
        // Clique no fundo escurecido (fora do painel) fecha.
        if (e.target === e.currentTarget) e.currentTarget.close();
      }}
      className={[
        "bg-card text-foreground shadow-elevated m-0 w-full max-w-none overflow-hidden p-0",
        "fixed inset-x-0 top-auto bottom-0 max-h-[88dvh] rounded-t-[1.75rem]",
        "sm:inset-0 sm:m-auto sm:h-fit sm:max-w-md sm:rounded-3xl",
        "transition-[translate,opacity,display,overlay] transition-discrete duration-300 ease-(--ease-out-soft) motion-reduce:transition-none",
        "translate-y-full open:translate-y-0 starting:open:translate-y-full",
        "sm:translate-y-3 sm:opacity-0 sm:open:translate-y-0 sm:open:opacity-100 sm:starting:open:translate-y-3 sm:starting:open:opacity-0",
        "backdrop:bg-black/0 open:backdrop:bg-black/50 starting:open:backdrop:bg-black/0",
        "backdrop:transition-[background-color,display,overlay] backdrop:transition-discrete backdrop:duration-300 motion-reduce:backdrop:transition-none",
        sheetDrag.dragging ? "" : "[transition-property:translate,opacity,display,overlay,transform]",
      ].join(" ")}
    >
      {p ? (
        <div className="flex max-h-[88dvh] flex-col overflow-y-auto overscroll-contain px-5 pt-2 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:pt-5">
          <div {...sheetDrag.handlers} className="-mx-5 -mt-2 mb-1 flex shrink-0 cursor-grab touch-none justify-center pt-2 pb-2 select-none sm:hidden">
            <span aria-hidden className="bg-muted-foreground/30 block h-1.5 w-10 rounded-full" />
          </div>

          <div className="flex items-start gap-4">
            <Avatar name={p.fullName} src={p.avatarUrl} size="2xl" decorative className="squircle shadow-card rounded-[1.6rem]" />
            <div className="min-w-0 flex-1 pt-1">
              <h2 id="colega-nome" className="text-[1.4rem] leading-tight font-extrabold tracking-[-0.025em] text-balance [overflow-wrap:anywhere]">
                {p.fullName}
              </h2>
              {p.displayName && p.displayName !== p.fullName ? (
                <p className="text-muted-foreground mt-0.5 text-sm">Chamado(a) de {p.displayName}</p>
              ) : null}
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {p.isMe ? <Badge>Você</Badge> : null}
                {p.isTutor ? (
                  <Badge variant="secondary">
                    <GraduationCap aria-hidden />
                    Monitor
                  </Badge>
                ) : null}
                {p.carpool ? (
                  <Badge variant="success">
                    <Car aria-hidden />
                    Topa carona
                  </Badge>
                ) : null}
                {p.tags.map((t) => (
                  <Badge key={t} variant="muted">
                    {t}
                  </Badge>
                ))}
              </div>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Fechar"
              onClick={() => ref.current?.close()}
              className="-mt-1 -mr-2"
            >
              <X aria-hidden />
            </Button>
          </div>

          <SocialDetails info={p.social} className="mt-5" />

          <dl className="bg-background/60 mt-5 flex flex-col rounded-2xl border">
            <InfoRow icon={<Users aria-hidden />} label="Grupo prático" value={p.groupName ?? "Ainda sem grupo"} />
            {p.cityLabel ? <InfoRow icon={<MapPin aria-hidden />} label="Mora em" value={p.cityLabel} /> : null}
            {p.birthday ? (
              <InfoRow
                icon={<Cake aria-hidden />}
                label="Aniversário"
                value={
                  <span className="flex items-center gap-2">
                    <span data-numeric>{p.birthday}</span>
                    {p.birthdayToday ? <Badge variant="highlight">É hoje!</Badge> : null}
                  </span>
                }
              />
            ) : null}
          </dl>

          <div className="mt-5 flex flex-col gap-2.5">
            {p.whatsappUrl ? (
              <>
                <Button asChild size="lg" className="w-full">
                  <a href={p.whatsappUrl} target="_blank" rel="noopener noreferrer">
                    <MessageCircle aria-hidden />
                    {p.isMe ? "Abrir meu WhatsApp" : "Chamar no WhatsApp"}
                  </a>
                </Button>
                <p className="text-muted-foreground flex items-center justify-center gap-1.5 text-sm">
                  <Phone className="size-3.5" aria-hidden />
                  <span data-numeric className="select-all">
                    {p.phoneDisplay}
                  </span>
                </p>
              </>
            ) : null}
            {p.email ? (
              <Button asChild variant="outline" className="w-full">
                <a href={`mailto:${p.email}`}>
                  <Mail aria-hidden />
                  <span className="truncate">{p.email}</span>
                </a>
              </Button>
            ) : null}
            {p.contactHidden ? (
              <p className="bg-muted text-muted-foreground flex items-start gap-2.5 rounded-xl px-3.5 py-3 text-sm text-pretty">
                <Lock className="mt-0.5 size-4 shrink-0" aria-hidden />
                Preferiu não mostrar telefone e e-mail. Dá para falar com {p.shortName.split(" ")[0]} no grupo da turma.
              </p>
            ) : !p.whatsappUrl && !p.email ? (
              <p className="bg-muted text-muted-foreground rounded-xl px-3.5 py-3 text-sm text-pretty">
                Ainda não cadastrou um contato.
              </p>
            ) : null}
            {p.kudosHref ? (
              <Button asChild variant="ghost" className="text-primary w-full">
                <Link href={p.kudosHref}>
                  <PartyPopper aria-hidden />
                  Elogiar {p.shortName.split(" ")[0]} no mural
                </Link>
              </Button>
            ) : null}
            {p.isMe ? (
              <Button asChild variant="ghost" className="w-full">
                <Link href="/perfil">
                  <UserRound aria-hidden />
                  Editar meu perfil e privacidade
                </Link>
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}
    </dialog>
  );
}

function InfoRow({ icon, label, value }: { icon: ReactNode; label: string; value: ReactNode }) {
  return (
    <div className="flex min-h-13 items-center gap-3 px-4 py-2.5 not-first:border-t">
      <span className="bg-primary/10 text-primary grid size-8 shrink-0 place-items-center rounded-full [&_svg]:size-4">
        {icon}
      </span>
      <dt className="text-muted-foreground text-sm">{label}</dt>
      <dd className="ml-auto min-w-0 text-right text-sm font-semibold">{value}</dd>
    </div>
  );
}
