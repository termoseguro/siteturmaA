import type { Metadata } from "next";
import { ScrollText } from "lucide-react";

import { EmptyState } from "@/components/common/empty-state";
import { DateBlock } from "@/components/meetings/date-block";
import { NewMeeting } from "@/components/meetings/admin/meeting-form";
import { Badge } from "@/components/ui/badge";
import { List, ListItem } from "@/components/ui/list";
import { formatMeetingWhen, MEETING_KIND_LABEL, MEETING_STATUS_LABEL } from "@/lib/meetings";
import { getActiveSemester } from "@/lib/semesters";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Reuniões e atas" };

export default async function AdminReunioesPage() {
  const supabase = await createClient();
  const semester = await getActiveSemester();
  const [{ data: meetings }, { data: minutes }] = await Promise.all([
    semester
      ? supabase
          .from("meetings")
          .select("id, kind, title, starts_at, status, items:meeting_agenda_items(status)")
          .eq("semester_id", semester.id)
          .order("starts_at", { ascending: false })
      : Promise.resolve({ data: [] as never[] }),
    supabase.from("meeting_minutes").select("meeting_id, published_at"),
  ]);
  const minutesBy = new Map((minutes ?? []).map((m) => [m.meeting_id, m.published_at]));

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-bold tracking-[-0.02em]">Reuniões e atas</h1>
          <p className="text-muted-foreground text-sm text-pretty">
            Marque reuniões e assembleias, monte a pauta com as sugestões da turma e publique a ata depois.
          </p>
        </div>
        <NewMeeting />
      </header>

      {meetings && meetings.length > 0 ? (
        <List>
          {meetings.map((m) => {
            const suggestions = m.items.filter((i) => i.status === "sugerido").length;
            const hasMinutes = minutesBy.has(m.id);
            const publishedMinutes = Boolean(minutesBy.get(m.id));
            return (
              <ListItem
                key={m.id}
                href={`/admin/reunioes/${m.id}`}
                leading={<DateBlock iso={m.starts_at} muted={m.status !== "agendada"} className="size-11 [&>span:first-child]:text-base" />}
                title={m.title}
                subtitle={`${MEETING_KIND_LABEL[m.kind]} · ${formatMeetingWhen(m.starts_at)}`}
                trailing={
                  <span className="flex flex-col items-end gap-1">
                    {suggestions > 0 && m.status === "agendada" ? (
                      <Badge variant="highlight">
                        {suggestions} {suggestions === 1 ? "sugestão" : "sugestões"}
                      </Badge>
                    ) : null}
                    {m.status === "realizada" ? (
                      <Badge variant={publishedMinutes ? "success" : "warning"}>
                        {publishedMinutes ? "Ata publicada" : hasMinutes ? "Ata em rascunho" : "Falta a ata"}
                      </Badge>
                    ) : (
                      <Badge variant={m.status === "cancelada" ? "muted" : "secondary"}>{MEETING_STATUS_LABEL[m.status]}</Badge>
                    )}
                  </span>
                }
              />
            );
          })}
        </List>
      ) : (
        <EmptyState
          icon={<ScrollText aria-hidden />}
          title="Nenhuma reunião ainda"
          description="Crie a primeira reunião ou assembleia. A turma vê a pauta em Mais > Reuniões e pode sugerir assuntos."
        />
      )}
    </div>
  );
}
