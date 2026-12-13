import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CalendarClock, Download, FileText, Lightbulb, MapPin, UsersRound } from "lucide-react";

import { AnnouncementBody } from "@/components/announcements/announcement-body";
import { BackLink } from "@/components/announcements/back-link";
import { PageTransition } from "@/components/brand/page-transition";
import { ItemSupportButton } from "@/components/meetings/item-support-button";
import { MeetingKindIcon } from "@/components/meetings/kind-icon";
import { SuggestForm } from "@/components/meetings/suggest-form";
import { WithdrawButton } from "@/components/meetings/withdraw-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getCurrentProfile } from "@/lib/auth/guards";
import { formatDate } from "@/lib/dates";
import { acceptsSuggestions, formatMeetingWhen, MEETING_KIND_LABEL } from "@/lib/meetings";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Reunião" };

type Item = {
  id: string;
  title: string;
  description: string | null;
  status: string;
  origin: string;
  proposed_by: string | null;
  support_count: number;
  sort_order: number;
  outcome: string | null;
  staff_note: string | null;
  created_at: string;
  author: { full_name: string; display_name: string | null } | null;
};

function authorName(i: Item) {
  if (i.origin !== "aluno" || !i.author) return null;
  return i.author.display_name || i.author.full_name;
}

export default async function ReuniaoPage({ params }: PageProps<"/[semestre]/reunioes/[id]">) {
  const { semestre, id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const me = (await getCurrentProfile())!;
  const supabase = await createClient();

  const [{ data: meeting }, { data: minutes }, { data: itemsRaw }, { data: supports }] = await Promise.all([
    supabase.from("meetings").select("id, kind, title, description, location, starts_at, status, suggestions_open").eq("id", id).maybeSingle(),
    supabase.from("meeting_minutes").select("body, attendees_count, file_path, file_name, published_at").eq("meeting_id", id).maybeSingle(),
    supabase
      .from("meeting_agenda_items")
      .select(
        "id, title, description, status, origin, proposed_by, support_count, sort_order, outcome, staff_note, created_at, author:profiles!meeting_agenda_items_proposed_by_fkey(full_name, display_name)",
      )
      .eq("meeting_id", id),
    supabase.from("meeting_item_supports").select("item_id").eq("student_id", me.id),
  ]);
  if (!meeting) notFound();

  const items = (itemsRaw ?? []) as Item[];
  const supported = new Set((supports ?? []).map((s) => s.item_id));
  const agenda = items.filter((i) => i.status === "pauta").sort((a, b) => a.sort_order - b.sort_order || a.created_at.localeCompare(b.created_at));
  const suggestions = items.filter((i) => i.status === "sugerido").sort((a, b) => b.support_count - a.support_count);
  const declined = items.filter((i) => i.status === "recusado");
  const open = acceptsSuggestions(meeting);
  const canSupport = meeting.status === "agendada";
  const published = Boolean(minutes?.published_at);
  const outcomes = published ? agenda.filter((i) => i.outcome) : [];

  return (
    <PageTransition>
      <article className="flex flex-col gap-7">
        <BackLink href={`/${semestre}/reunioes`} label="Reuniões" />

        <header className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="secondary">
              <MeetingKindIcon kind={meeting.kind} /> {MEETING_KIND_LABEL[meeting.kind]}
            </Badge>
            {meeting.status === "cancelada" ? <Badge variant="danger">Cancelada</Badge> : null}
            {meeting.status === "realizada" ? <Badge variant="success">Realizada</Badge> : null}
          </div>
          <h1 className="text-[2rem] leading-[1.1] font-extrabold tracking-[-0.03em] text-balance">{meeting.title}</h1>
          <dl className="text-muted-foreground flex flex-col gap-1 text-[0.95rem]">
            <div className="flex items-center gap-2">
              <dt className="sr-only">Quando</dt>
              <CalendarClock className="size-4 shrink-0" aria-hidden />
              <dd className="first-letter:uppercase">{formatMeetingWhen(meeting.starts_at)}</dd>
            </div>
            {meeting.location ? (
              <div className="flex items-center gap-2">
                <dt className="sr-only">Onde</dt>
                <MapPin className="size-4 shrink-0" aria-hidden />
                <dd>{meeting.location}</dd>
              </div>
            ) : null}
          </dl>
          {meeting.description ? <AnnouncementBody text={meeting.description} className="text-[0.98rem]" /> : null}
        </header>

        {published && minutes ? (
          <section aria-labelledby="ata" className="squircle bg-card shadow-card flex flex-col gap-5 rounded-3xl border p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 id="ata" className="text-xl font-bold tracking-[-0.02em]">
                  Ata
                </h2>
                <p className="text-muted-foreground text-sm">
                  Publicada em {formatDate(minutes.published_at!)}
                  {minutes.attendees_count ? ` · ${minutes.attendees_count} presentes` : ""}
                </p>
              </div>
              {minutes.file_path ? (
                <div className="flex gap-1.5">
                  <Button asChild size="sm" variant="outline">
                    <a href={`/api/arquivos/ata/${meeting.id}`} target="_blank" rel="noopener">
                      <FileText aria-hidden /> Abrir ata assinada
                    </a>
                  </Button>
                  <Button asChild size="icon" variant="ghost" aria-label="Baixar ata">
                    <a href={`/api/arquivos/ata/${meeting.id}?baixar=1`}>
                      <Download aria-hidden />
                    </a>
                  </Button>
                </div>
              ) : null}
            </div>

            {outcomes.length > 0 ? (
              <div className="flex flex-col gap-2">
                <h3 className="text-base font-bold">O que ficou decidido</h3>
                <ol className="flex flex-col gap-2">
                  {outcomes.map((i) => (
                    <li key={i.id} className="bg-primary/6 rounded-xl px-3.5 py-3">
                      <p className="text-sm font-bold">{i.title}</p>
                      <p className="text-sm whitespace-pre-line text-pretty">{i.outcome}</p>
                    </li>
                  ))}
                </ol>
              </div>
            ) : null}

            {minutes.body.trim() ? <AnnouncementBody text={minutes.body} className="text-[0.98rem]" /> : null}
          </section>
        ) : meeting.status === "realizada" ? (
          <p className="bg-muted text-muted-foreground rounded-2xl px-4 py-3 text-sm">
            A reunião já aconteceu. A ata está sendo preparada pela representação e aparece aqui quando for publicada.
          </p>
        ) : null}

        <section aria-labelledby="pauta" className="flex flex-col gap-3">
          <div>
            <h2 id="pauta" className="text-xl font-bold tracking-[-0.02em]">
              Pauta
            </h2>
            {canSupport && agenda.length > 0 ? (
              <p className="text-muted-foreground text-sm">Apoie os itens que você quer ver discutidos com prioridade.</p>
            ) : null}
          </div>
          {agenda.length > 0 ? (
            <ol className="surface squircle flex flex-col overflow-hidden rounded-2xl">
              {agenda.map((i, n) => (
                <li key={i.id} className="flex items-start gap-3 px-4 py-3.5 not-first:border-t">
                  <span
                    data-numeric
                    aria-hidden
                    className="bg-secondary text-secondary-foreground mt-0.5 grid size-7 shrink-0 place-items-center rounded-full text-sm font-bold"
                  >
                    {n + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="leading-snug font-semibold">{i.title}</p>
                    {i.description ? <p className="text-muted-foreground mt-0.5 text-sm whitespace-pre-line text-pretty">{i.description}</p> : null}
                    {authorName(i) ? <p className="text-muted-foreground mt-1 text-xs">Sugerido por {authorName(i)}</p> : null}
                  </div>
                  <ItemSupportButton itemId={i.id} supported={supported.has(i.id)} count={i.support_count} disabled={!canSupport} />
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-muted-foreground text-sm">A representação ainda está montando a pauta.</p>
          )}
        </section>

        {open || suggestions.length > 0 ? (
          <section aria-labelledby="sugestoes" className="flex flex-col gap-3">
            <div>
              <h2 id="sugestoes" className="flex items-center gap-2 text-xl font-bold tracking-[-0.02em]">
                <Lightbulb className="text-primary size-5" aria-hidden /> Sugestões da turma
              </h2>
              <p className="text-muted-foreground text-sm">
                {open
                  ? "Ainda não estão na pauta. As mais apoiadas ajudam a representação a decidir."
                  : "Sugestões encerradas para esta reunião."}
              </p>
            </div>
            {suggestions.length > 0 ? (
              <ul className="flex flex-col gap-2">
                {suggestions.map((i) => (
                  <li key={i.id} className="bg-card flex items-start gap-3 rounded-2xl border px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="leading-snug font-semibold">{i.title}</p>
                      {i.description ? <p className="text-muted-foreground mt-0.5 line-clamp-3 text-sm text-pretty">{i.description}</p> : null}
                      <p className="text-muted-foreground mt-1 text-xs">
                        {i.proposed_by === me.id ? "Sua sugestão" : `Sugerido por ${authorName(i) ?? "colega"}`}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <ItemSupportButton itemId={i.id} supported={supported.has(i.id)} count={i.support_count} disabled={!canSupport} />
                      {i.proposed_by === me.id && open ? <WithdrawButton itemId={i.id} /> : null}
                    </div>
                  </li>
                ))}
              </ul>
            ) : null}
            {open ? <SuggestForm meetingId={meeting.id} /> : null}
          </section>
        ) : null}

        {declined.length > 0 ? (
          <details className="group bg-card rounded-2xl border">
            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 px-4 text-sm font-semibold">
              <span className="flex items-center gap-2">
                <UsersRound className="text-muted-foreground size-4" aria-hidden />
                Ficaram fora da pauta ({declined.length})
              </span>
              <span className="text-muted-foreground text-xs group-open:hidden">Ver motivos</span>
            </summary>
            <ul className="flex flex-col gap-3 border-t px-4 py-3">
              {declined.map((i) => (
                <li key={i.id} className={cn("text-sm")}>
                  <p className="font-semibold">{i.title}</p>
                  <p className="text-muted-foreground">{i.staff_note ? `Motivo: ${i.staff_note}` : "Sem motivo registrado."}</p>
                </li>
              ))}
            </ul>
          </details>
        ) : null}
      </article>
    </PageTransition>
  );
}
