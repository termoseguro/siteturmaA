import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, Clock, EyeOff, MessageCircle } from "lucide-react";
import { z } from "zod";

import { PageTransition } from "@/components/brand/page-transition";
import { CLASSIFIED_TONE, ClassifiedIcon } from "@/components/classifieds/category-icon";
import { OwnerActions } from "@/components/classifieds/owner-actions";
import { ReportForm } from "@/components/classifieds/report-form";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getCurrentProfile, isStaff } from "@/lib/auth/guards";
import { CLASSIFIED_CATEGORY_LABEL, daysLeft, formatPrice } from "@/lib/classifieds";
import { formatDate } from "@/lib/dates";
import { whatsappLink } from "@/lib/phone";
import { getSemesterByCode } from "@/lib/semesters";
import { signedAvatarUrls, signedClassifiedUrls } from "@/lib/storage";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Anúncio" };

export default async function AnuncioPage({ params }: PageProps<"/[semestre]/classificados/[id]">) {
  const { semestre, id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const semester = (await getSemesterByCode(semestre))!;
  const profile = (await getCurrentProfile())!;
  const supabase = await createClient();

  const { data: c } = await supabase
    .from("classifieds")
    .select(
      "id, author_id, category, title, body, price, currency, photo_path, status, hidden_reason, expires_at, created_at, author:profiles!classifieds_author_id_fkey(full_name, display_name, avatar_path)",
    )
    .eq("id", id)
    .maybeSingle();
  if (!c) notFound();

  const own = c.author_id === profile.id;
  const expired = new Date(c.expires_at) <= new Date();
  const isOpen = c.status === "active" && !expired;

  // WhatsApp do autor via get_directory(), que já respeita "esconder contato".
  const [{ data: directory }, photos, avatars] = await Promise.all([
    own ? Promise.resolve({ data: [] }) : supabase.rpc("get_directory", { p_semester_id: semester.id }),
    signedClassifiedUrls([c.photo_path]),
    signedAvatarUrls([c.author?.avatar_path]),
  ]);
  const phone = directory?.find((d) => d.student_id === c.author_id)?.phone_e164 ?? null;
  const authorName = c.author?.display_name || c.author?.full_name || "Colega";
  const price = formatPrice(c.price, c.currency);
  const photo = c.photo_path ? photos[c.photo_path] : null;
  const message = `Oi! Vi seu anúncio "${c.title}" no portal da turma. Ainda está disponível?`;
  const base = `/${semestre}/classificados`;

  return (
    <PageTransition>
      <div className="flex flex-col gap-5">
        <Link
          href={base}
          className="text-primary focus-visible:ring-ring/40 -ml-1 inline-flex w-fit items-center gap-0.5 rounded-lg text-sm font-semibold outline-none focus-visible:ring-[3px]"
        >
          <ChevronLeft className="size-4" aria-hidden /> Classificados
        </Link>

        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element -- URL temporária do Storage privado
          <img src={photo} alt={c.title} className="squircle aspect-[4/3] w-full rounded-3xl border object-cover" />
        ) : (
          <div className={cn("squircle grid aspect-[2/1] w-full place-items-center rounded-3xl [&_svg]:size-12", CLASSIFIED_TONE[c.category])}>
            <ClassifiedIcon category={c.category} />
          </div>
        )}

        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="secondary">{CLASSIFIED_CATEGORY_LABEL[c.category]}</Badge>
            {c.status === "closed" ? <Badge variant="muted">Encerrado</Badge> : null}
            {c.status === "hidden" ? <Badge variant="danger">Oculto pela representação</Badge> : null}
            {c.status === "active" && expired ? <Badge variant="warning">Vencido</Badge> : null}
          </div>
          <h1 className="text-[1.75rem] leading-[1.15] font-extrabold tracking-[-0.03em] text-balance">{c.title}</h1>
          <p data-numeric className="text-primary text-2xl font-extrabold tracking-[-0.02em]">
            {price ?? "A combinar"}
          </p>
        </div>

        {c.body ? <p className="text-foreground/90 whitespace-pre-line text-pretty">{c.body}</p> : null}

        <div className="flex items-center gap-3">
          <Avatar name={authorName} src={c.author?.avatar_path ? avatars[c.author.avatar_path] : null} size="md" decorative />
          <div className="min-w-0 flex-1">
            <p className="truncate font-bold">{own ? "Você" : authorName}</p>
            <p className="text-muted-foreground flex items-center gap-1 text-xs">
              <Clock className="size-3" aria-hidden />
              Publicado em <time dateTime={c.created_at}>{formatDate(c.created_at)}</time>
              {isOpen ? ` · vence em ${daysLeft(c.expires_at)} dias` : null}
            </p>
          </div>
        </div>

        {own && c.status === "hidden" ? (
          <p className="bg-destructive/10 text-destructive flex gap-2 rounded-xl px-3.5 py-3 text-sm font-medium">
            <EyeOff className="mt-0.5 size-4 shrink-0" aria-hidden />
            {c.hidden_reason || "A representação ocultou este anúncio."} Fale com a representação se achar que foi engano.
          </p>
        ) : null}

        {own ? (
          <OwnerActions
            id={c.id}
            editHref={`${base}/${c.id}/editar`}
            listHref={base}
            isOpen={isOpen}
            canReopen={c.status !== "hidden"}
          />
        ) : isOpen ? (
          phone ? (
            <Button asChild variant="brand" size="lg">
              <a href={`${whatsappLink(phone)}?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener noreferrer">
                <MessageCircle aria-hidden /> Chamar no WhatsApp
              </a>
            </Button>
          ) : (
            <p className="text-muted-foreground bg-muted rounded-xl px-3.5 py-3 text-sm">
              {authorName.split(" ")[0]} deixou o contato oculto. Procure na sala ou pelo grupo da turma.
            </p>
          )
        ) : null}

        {!own && isOpen && !isStaff(profile) ? <ReportForm id={c.id} /> : null}
      </div>
    </PageTransition>
  );
}
