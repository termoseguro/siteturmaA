import type { Metadata } from "next";
import Link from "next/link";
import { FileCheck2, MapPin, ScrollText } from "lucide-react";

import { PageHeader } from "@/components/brand/page-header";
import { PageTransition } from "@/components/brand/page-transition";
import { SectionHeading } from "@/components/brand/section-heading";
import { EmptyState } from "@/components/common/empty-state";
import { DateBlock } from "@/components/meetings/date-block";
import { Badge } from "@/components/ui/badge";
import { List, ListItem } from "@/components/ui/list";
import { acceptsSuggestions, formatMeetingWhen, MEETING_KIND_LABEL } from "@/lib/meetings";
import { getSemesterByCode } from "@/lib/semesters";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Reuniões e atas" };

export default async function ReunioesPage({ params }: PageProps<"/[semestre]/reunioes">) {
  const { semestre } = await params;
  const semester = (await getSemesterByCode(semestre))!;
  const supabase = await createClient();
  const base = `/${semestre}/reunioes`;

  const [{ data: meetings }, { data: minutes }] = await Promise.all([
    supabase
      .from("meetings")
      .select("id, kind, title, location, starts_at, status, suggestions_open, items:meeting_agenda_items(status)")
      .eq("semester_id", semester.id)
      .order("starts_at", { ascending: true }),
    // RLS: só atas publicadas.
    supabase.from("meeting_minutes").select("meeting_id, attendees_count, published_at"),
  ]);
  const minutesBy = new Map((minutes ?? []).map((m) => [m.meeting_id, m]));
  const now = new Date();
  // Uma reunião continua em "Próximas" até 6 horas depois do início.
  const cutoff = now.getTime() - 6 * 3600_000;
  const upcoming = (meetings ?? []).filter((m) => m.status === "agendada" && new Date(m.starts_at).getTime() >= cutoff);
  const past = (meetings ?? []).filter((m) => !upcoming.includes(m)).reverse();

  return (
    <PageTransition>
      <div className="flex flex-col gap-7">
        <PageHeader
          title="Reuniões"
          description="Pauta das próximas reuniões e assembleias, e as atas de tudo que já foi decidido. Sugira assuntos e apoie o que importa para você."
        />

        <section className="flex flex-col gap-3" aria-labelledby="proximas">
          <h2 id="proximas" className="text-xl font-bold tracking-[-0.02em]">
            Próximas
          </h2>
          {upcoming.length > 0 ? (
            <ul className="flex flex-col gap-3">
              {upcoming.map((m) => {
                const onAgenda = m.items.filter((i) => i.status === "pauta").length;
                const suggested = m.items.filter((i) => i.status === "sugerido").length;
                const open = acceptsSuggestions(m, now);
                return (
                  <li key={m.id}>
                    <Link
                      href={`${base}/${m.id}`}
                      className="squircle bg-card shadow-card hover:bg-accent/40 focus-visible:ring-ring/40 flex gap-4 rounded-3xl border p-4 transition-colors outline-none focus-visible:ring-[3px]"
                    >
                      <DateBlock iso={m.starts_at} />
                      <span className="flex min-w-0 flex-1 flex-col gap-1">
                        <span className="text-muted-foreground text-xs font-semibold">{MEETING_KIND_LABEL[m.kind]}</span>
                        <span className="text-lg leading-snug font-bold tracking-[-0.015em] text-balance">{m.title}</span>
                        <span className="text-muted-foreground text-sm first-letter:uppercase">{formatMeetingWhen(m.starts_at)}</span>
                        {m.location ? (
                          <span className="text-muted-foreground flex items-center gap-1 text-sm">
                            <MapPin className="size-3.5 shrink-0" aria-hidden />
                            <span className="truncate">{m.location}</span>
                          </span>
                        ) : null}
                        <span className="mt-1.5 flex flex-wrap items-center gap-1.5">
                          <Badge variant="secondary">
                            {onAgenda} {onAgenda === 1 ? "item na pauta" : "itens na pauta"}
                          </Badge>
                          {suggested > 0 ? (
                            <Badge variant="muted">
                              {suggested} {suggested === 1 ? "sugestão" : "sugestões"}
                            </Badge>
                          ) : null}
                          {open ? <Badge variant="highlight">Aceitando sugestões</Badge> : null}
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <EmptyState
              icon={<ScrollText aria-hidden />}
              title="Nenhuma reunião marcada"
              description="Quando a representação marcar uma reunião ou assembleia, a pauta aparece aqui e você pode sugerir assuntos."
            />
          )}
        </section>

        {past.length > 0 ? (
          <section className="flex flex-col gap-3">
            <SectionHeading title="Histórico e atas" />
            <List>
              {past.map((m) => {
                const mm = minutesBy.get(m.id);
                return (
                  <ListItem
                    key={m.id}
                    href={`${base}/${m.id}`}
                    leading={<DateBlock iso={m.starts_at} muted={!mm} className="size-11 [&>span:first-child]:text-base" />}
                    title={m.title}
                    subtitle={
                      mm
                        ? `${MEETING_KIND_LABEL[m.kind]}${mm.attendees_count ? ` · ${mm.attendees_count} presentes` : ""}`
                        : MEETING_KIND_LABEL[m.kind]
                    }
                    trailing={
                      m.status === "cancelada" ? (
                        <Badge variant="muted">Cancelada</Badge>
                      ) : mm ? (
                        <Badge variant="success">
                          <FileCheck2 aria-hidden /> Ata
                        </Badge>
                      ) : (
                        <Badge variant="muted">Ata em preparo</Badge>
                      )
                    }
                  />
                );
              })}
            </List>
          </section>
        ) : null}
      </div>
    </PageTransition>
  );
}
