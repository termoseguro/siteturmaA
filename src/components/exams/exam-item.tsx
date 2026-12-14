import { CalendarDays, Download, ExternalLink, MapPin, Users } from "lucide-react";

import { ExamTag } from "@/components/exams/exam-tag";
import { StepsText } from "@/components/links/steps-text";
import { Badge } from "@/components/ui/badge";
import { diffDays } from "@/lib/calendar/dates";
import { formatDate } from "@/lib/dates";
import { APP_TIMEZONE } from "@/lib/env";
import { examName, examWhen, type ExamWhen } from "@/lib/exams";
import { fileTypeLabel, formatBytes, urlHost } from "@/lib/files";
import { cn } from "@/lib/utils";

export type ExamFile = {
  id: string;
  title: string;
  url: string | null;
  file_path: string | null;
  file_name: string | null;
  file_size: number | null;
  mime_type: string | null;
  created_at: string;
};

export type ExamRow = {
  id: string;
  subject_id: string;
  kind: string;
  label: string | null;
  practical_group_id: string | null;
  starts_at: string | null;
  ends_at: string | null;
  all_day: boolean;
  location: string | null;
  content_md: string | null;
  updated_at: string;
  practical_groups: { name: string } | null;
  exam_files: ExamFile[];
};

/** "Hoje", "Amanhã", "em 12 dias", "Já foi". */
export function countdown(when: ExamWhen, today: string): { text: string; tone: "today" | "soon" | "later" | "past" } | null {
  if (!when.ymd) return null;
  const d = diffDays(today, when.ymd);
  if (d < 0) return { text: "Já foi", tone: "past" };
  if (d === 0) return { text: "Hoje", tone: "today" };
  if (d === 1) return { text: "Amanhã", tone: "today" };
  return { text: `em ${d} dias`, tone: d <= 7 ? "soon" : "later" };
}

/** Uma prova na tela do aluno: sigla, data, local, o que cai e anexos. */
export function ExamItem({ e, today }: { e: ExamRow; today: string }) {
  const when = examWhen(e, APP_TIMEZONE);
  const cd = countdown(when, today);
  const past = cd?.tone === "past";
  const files = [...e.exam_files].sort((a, b) => a.created_at.localeCompare(b.created_at));

  return (
    <li id={`prova-${e.id}`} className="flex scroll-mt-24 flex-col gap-3 px-4 py-4 not-first:border-t">
      <div className="flex items-start gap-3">
        <ExamTag kind={e.kind} label={e.label} muted={past} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <h3 className={cn("text-[1.05rem] leading-snug font-bold tracking-[-0.015em]", past && "text-muted-foreground")}>
              {examName(e.kind, e.label)}
            </h3>
            {cd ? (
              <Badge variant={COUNTDOWN_BADGE[cd.tone]}>
                {cd.text}
              </Badge>
            ) : null}
          </div>
          <p className="text-muted-foreground mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.85rem] leading-snug">
            <span className="text-foreground/80 inline-flex items-center gap-1 font-medium">
              <CalendarDays className="size-3.5 shrink-0" aria-hidden />
              {when.dateLabel ? (
                <time data-numeric dateTime={e.starts_at ?? undefined}>
                  {when.dateLabel}
                  {when.timeLabel ? `, ${when.timeLabel}` : ""}
                </time>
              ) : (
                "Data ainda não divulgada"
              )}
            </span>
            {e.location ? (
              <span className="inline-flex min-w-0 items-center gap-1">
                <MapPin className="size-3.5 shrink-0" aria-hidden />
                {e.location}
              </span>
            ) : null}
            {e.practical_groups ? (
              <span className="inline-flex items-center gap-1">
                <Users className="size-3.5 shrink-0" aria-hidden />
                Só {e.practical_groups.name}
              </span>
            ) : null}
          </p>
        </div>
      </div>

      {e.content_md ? (
        <div className="sm:pl-14">
          <StepsText text={e.content_md} className="text-foreground/85 text-[0.95rem]" />
        </div>
      ) : (
        <p className="text-muted-foreground text-sm sm:pl-14">A matéria ainda não foi divulgada. Assim que sair, aparece aqui e no grupo.</p>
      )}

      {files.length > 0 ? (
        <ul className="flex flex-col gap-2 sm:pl-14" aria-label="Anexos">
          {files.map((f) => {
            const href = f.file_path ? `/api/arquivos/prova/${f.id}` : (f.url ?? "#");
            const meta = f.file_path
              ? [fileTypeLabel(f.mime_type, f.file_name), formatBytes(f.file_size)].filter(Boolean).join(" · ")
              : urlHost(f.url ?? "");
            return (
              <li key={f.id}>
                <a
                  href={f.file_path ? `${href}?baixar=1` : href}
                  target={f.file_path ? undefined : "_blank"}
                  rel={f.file_path ? undefined : "noopener noreferrer"}
                  className="bg-secondary/60 hover:bg-secondary focus-visible:ring-ring/40 flex min-h-12 items-center gap-3 rounded-xl px-3.5 py-2.5 transition-colors outline-none focus-visible:ring-[3px]"
                >
                  {f.file_path ? (
                    <Download className="text-primary size-4 shrink-0" aria-hidden />
                  ) : (
                    <ExternalLink className="text-primary size-4 shrink-0" aria-hidden />
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{f.title}</span>
                    <span className="text-muted-foreground block text-xs">{meta}</span>
                  </span>
                </a>
              </li>
            );
          })}
        </ul>
      ) : null}

      <p className="text-muted-foreground text-xs sm:pl-14">
        Atualizada em <time dateTime={e.updated_at}>{formatDate(e.updated_at)}</time>
      </p>
    </li>
  );
}


/** Cor da etiqueta de contagem regressiva. */
export const COUNTDOWN_BADGE = { today: "highlight", soon: "danger", later: "secondary", past: "muted" } as const;
