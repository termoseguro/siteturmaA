import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, Clock, CreditCard, MessageCircle, Truck } from "lucide-react";
import { z } from "zod";

import { PageTransition } from "@/components/brand/page-transition";
import { JoinForm } from "@/components/group-buys/join-form";
import { OrganizerActions } from "@/components/group-buys/organizer-actions";
import { Badge } from "@/components/ui/badge";
import { getCurrentProfile, isStaff } from "@/lib/auth/guards";
import { brl, deadlineLabel } from "@/lib/group-buys";
import { whatsappLink } from "@/lib/phone";
import { getSemesterByCode } from "@/lib/semesters";
import { signedUrlsFor } from "@/lib/storage";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Compra em grupo" };

export default async function LotePage({ params }: PageProps<"/[semestre]/compras/[id]">) {
  const { semestre, id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const semester = (await getSemesterByCode(semestre))!;
  const me = (await getCurrentProfile())!;
  const supabase = await createClient();
  const { data: l } = await supabase
    .from("board_posts")
    .select(
      "id, author_id, kind, title, description, unit_price, min_quantity, deadline, status, options, pickup_info, payment_info, photo_path, author:profiles!board_posts_author_id_fkey(full_name, display_name), interests:board_interests(student_id, option, quantity, note, created_at, student:profiles!board_interests_student_id_fkey(full_name, display_name))",
    )
    .eq("id", id)
    .maybeSingle();
  if (!l || l.kind !== "compra_coletiva") notFound();

  const organizer = l.author_id === me.id;
  const manage = organizer || isStaff(me);
  const now = new Date();
  const open = l.status === "open" && (!l.deadline || new Date(l.deadline) > now);
  const [photos, { data: directory }] = await Promise.all([
    signedUrlsFor("board", [l.photo_path]),
    supabase.rpc("get_directory", { p_semester_id: semester.id }),
  ]);
  const phones = new Map((directory ?? []).map((d) => [d.student_id, d.phone_e164]));
  const orgPhone = organizer ? null : phones.get(l.author_id);
  const interests = [...l.interests].sort((a, b) => a.created_at.localeCompare(b.created_at));
  const mine = interests.find((i) => i.student_id === me.id) ?? null;
  const total = interests.reduce((s, i) => s + i.quantity, 0);
  const byOption = new Map<string, number>();
  for (const i of interests) byOption.set(i.option ?? "Único", (byOption.get(i.option ?? "Único") ?? 0) + i.quantity);
  const photo = l.photo_path ? photos[l.photo_path] : null;
  const price = brl(l.unit_price);
  const orgName = l.author?.display_name || l.author?.full_name || "Colega";
  const base = `/${semestre}/compras`;

  return (
    <PageTransition>
      <div className="flex flex-col gap-5">
        <Link
          href={base}
          className="text-primary focus-visible:ring-ring/40 -ml-1 inline-flex w-fit items-center gap-0.5 rounded-lg text-sm font-semibold outline-none focus-visible:ring-[3px]"
        >
          <ChevronLeft className="size-4" aria-hidden /> Compras em grupo
        </Link>
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element -- URL temporária do Storage privado
          <img src={photo} alt={l.title} className="squircle aspect-[4/3] w-full rounded-3xl border object-cover" />
        ) : null}
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap gap-1.5">
            {open ? <Badge variant="success">Aberto</Badge> : null}
            {l.status === "closed" || (l.status === "open" && !open) ? <Badge variant="muted">Pedidos encerrados</Badge> : null}
            {l.status === "canceled" ? <Badge variant="danger">Cancelado</Badge> : null}
          </div>
          <h1 className="text-[1.75rem] leading-[1.15] font-extrabold tracking-[-0.03em] text-balance">{l.title}</h1>
          {price ? (
            <p data-numeric className="text-primary text-2xl font-extrabold">
              {price} <span className="text-muted-foreground text-sm font-semibold">por unidade</span>
            </p>
          ) : null}
          <p className="text-muted-foreground text-sm">Organiza: {organizer ? "você" : orgName}</p>
        </div>
        {l.description ? <p className="text-foreground/90 whitespace-pre-line text-pretty">{l.description}</p> : null}

        <dl className="surface squircle flex flex-col gap-3 rounded-2xl p-4 text-sm">
          {l.deadline ? (
            <div className="flex items-center gap-2.5">
              <Clock className="text-primary size-4 shrink-0" aria-hidden />
              <dt className="sr-only">Prazo</dt>
              <dd>{deadlineLabel(l.deadline, now)}</dd>
            </div>
          ) : null}
          {l.pickup_info ? (
            <div className="flex items-center gap-2.5">
              <Truck className="text-primary size-4 shrink-0" aria-hidden />
              <dt className="sr-only">Entrega</dt>
              <dd>{l.pickup_info}</dd>
            </div>
          ) : null}
          {l.payment_info ? (
            <div className="flex items-center gap-2.5">
              <CreditCard className="text-primary size-4 shrink-0" aria-hidden />
              <dt className="sr-only">Pagamento</dt>
              <dd>{l.payment_info}</dd>
            </div>
          ) : null}
          <div>
            <dt className="text-muted-foreground text-xs font-semibold">Pedidos até agora</dt>
            <dd data-numeric className="text-lg font-extrabold">
              {total} {total === 1 ? "unidade" : "unidades"}
              {l.min_quantity ? <span className="text-muted-foreground text-sm font-semibold"> de {l.min_quantity} para fechar</span> : null}
            </dd>
          </div>
          {byOption.size > 1 || (byOption.size === 1 && !byOption.has("Único")) ? (
            <div className="flex flex-wrap gap-1.5">
              {[...byOption].map(([opt, qty]) => (
                <span key={opt} className="bg-muted rounded-full px-2.5 py-1 text-xs font-semibold">
                  {opt}: <span data-numeric>{qty}</span>
                </span>
              ))}
            </div>
          ) : null}
        </dl>

        {open ? <JoinForm lotId={l.id} options={l.options} mine={mine} /> : null}
        {!open && mine ? (
          <p className="bg-success/10 text-success rounded-xl px-3.5 py-3 text-sm font-medium">
            Você está nesta compra: {mine.quantity} un.{mine.option ? ` (${mine.option})` : ""}.
          </p>
        ) : null}

        {orgPhone ? (
          <a
            href={whatsappLink(orgPhone)}
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary inline-flex items-center gap-1.5 self-start text-sm font-semibold underline-offset-4 hover:underline"
          >
            <MessageCircle className="size-4" aria-hidden /> Falar com {orgName.split(" ")[0]} no WhatsApp
          </a>
        ) : null}

        {manage ? (
          <section className="flex flex-col gap-3">
            <h2 className="text-lg font-bold tracking-[-0.02em]">{organizer ? "Você organiza esta compra" : "Só para a representação"}</h2>
            <OrganizerActions
              id={l.id}
              status={l.status as "open" | "closed" | "canceled"}
              editHref={`${base}/${l.id}/editar`}
              listHref={base}
              canEdit={organizer}
            />
          </section>
        ) : null}

        <section aria-labelledby="lista" className="flex flex-col gap-3">
          <h2 id="lista" className="text-lg font-bold tracking-[-0.02em]">
            Quem entrou ({interests.length})
          </h2>
          {interests.length ? (
            <ul className="bg-card divide-y rounded-2xl border">
              {interests.map((i) => {
                const name = i.student?.display_name || i.student?.full_name || "Colega";
                const phone = organizer && i.student_id !== me.id ? phones.get(i.student_id) : null;
                return (
                  <li key={i.student_id} className="flex items-center gap-3 px-4 py-3 text-sm">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{i.student_id === me.id ? "Você" : name}</span>
                      {organizer && i.note ? <span className="text-muted-foreground block truncate text-xs">{i.note}</span> : null}
                    </span>
                    <span data-numeric className="text-muted-foreground shrink-0">
                      {i.option ? `${i.option} · ` : ""}
                      {i.quantity} un.
                    </span>
                    {phone ? (
                      <a
                        href={whatsappLink(phone)}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`WhatsApp de ${name}`}
                        className="bg-success/12 text-success grid size-9 shrink-0 place-items-center rounded-full"
                      >
                        <MessageCircle className="size-4" aria-hidden />
                      </a>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-muted-foreground text-sm">Ninguém ainda. Seja a primeira pessoa!</p>
          )}
        </section>
      </div>
    </PageTransition>
  );
}
