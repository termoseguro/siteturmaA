import Link from "next/link";
import { ChevronRight } from "lucide-react";

import { DateBlock } from "@/components/meetings/date-block";
import { acceptsSuggestions, formatMeetingWhen, MEETING_KIND_LABEL } from "@/lib/meetings";
import { createClient } from "@/lib/supabase/server";

/** Na home: a próxima reunião, com convite para sugerir pauta quando estiver aberta. */
export async function NextMeetingCard({ semesterId, base }: { semesterId: string; base: string }) {
  const supabase = await createClient();
  const { data: m } = await supabase
    .from("meetings")
    .select("id, kind, title, starts_at, status, suggestions_open, items:meeting_agenda_items(status)")
    .eq("semester_id", semesterId)
    .eq("status", "agendada")
    .gte("starts_at", new Date().toISOString())
    .order("starts_at")
    .limit(1)
    .maybeSingle();
  if (!m) return null;
  const onAgenda = m.items.filter((i) => i.status === "pauta").length;
  const open = acceptsSuggestions(m);

  return (
    <Link
      href={`${base}/reunioes/${m.id}`}
      className="squircle bg-card shadow-card hover:bg-accent/40 focus-visible:ring-ring/40 flex items-center gap-4 rounded-3xl border p-4 transition-colors outline-none focus-visible:ring-[3px]"
    >
      <DateBlock iso={m.starts_at} />
      <span className="min-w-0 flex-1">
        <span className="text-muted-foreground block text-xs font-semibold">{MEETING_KIND_LABEL[m.kind]}</span>
        <span className="block truncate font-bold">{m.title}</span>
        <span className="text-muted-foreground block truncate text-sm first-letter:uppercase">{formatMeetingWhen(m.starts_at)}</span>
        <span className="text-primary mt-1 block text-sm font-semibold">
          {open ? "Sugira um assunto para a pauta" : `${onAgenda} ${onAgenda === 1 ? "item" : "itens"} na pauta`}
        </span>
      </span>
      <ChevronRight className="text-muted-foreground/60 size-5 shrink-0" aria-hidden />
    </Link>
  );
}
