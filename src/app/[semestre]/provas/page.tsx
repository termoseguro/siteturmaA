import type { Metadata } from "next";
import Link from "next/link";
import { ClipboardList, Plus } from "lucide-react";

import { PageHeader } from "@/components/brand/page-header";
import { PageTransition } from "@/components/brand/page-transition";
import { SectionHeading } from "@/components/brand/section-heading";
import { EmptyState } from "@/components/common/empty-state";
import { COUNTDOWN_BADGE, ExamItem, countdown, type ExamRow } from "@/components/exams/exam-item";
import { ExamTag } from "@/components/exams/exam-tag";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { List, ListItem } from "@/components/ui/list";
import { getCurrentProfile, isStaff } from "@/lib/auth/guards";
import { todayYmd } from "@/lib/calendar/dates";
import { APP_TIMEZONE } from "@/lib/env";
import { EXAM_KIND_ORDER, examName, examWhen } from "@/lib/exams";
import { getMyPracticalGroup } from "@/lib/practical-groups";
import { getSemesterByCode } from "@/lib/semesters";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Matéria das provas" };

export default async function ProvasPage({ params, searchParams }: PageProps<"/[semestre]/provas">) {
  const { semestre } = await params;
  const sp = await searchParams;
  const semester = (await getSemesterByCode(semestre))!;
  const me = (await getCurrentProfile())!;
  const staff = isStaff(me);
  const supabase = await createClient();
  const base = `/${semestre}/provas`;
  const filter = typeof sp.materia === "string" ? sp.materia : null;
  const today = todayYmd(APP_TIMEZONE);

  const [{ data: subjects }, { data }, myGroup] = await Promise.all([
    supabase.from("subjects").select("id, name").eq("semester_id", semester.id).order("name"),
    supabase
      .from("exams")
      .select(
        "id, subject_id, kind, label, practical_group_id, starts_at, ends_at, all_day, location, content_md, updated_at, practical_groups(name), exam_files(id, title, url, file_path, file_name, file_size, mime_type, created_at)",
      )
      .eq("semester_id", semester.id)
      .eq("status", "publicado"),
    getMyPracticalGroup(me.id),
  ]);

  // Prova de grupo prático: o aluno vê a da turma toda e a do próprio grupo (a representação vê todas).
  const rows = ((data ?? []) as ExamRow[]).filter(
    (e) => staff || !e.practical_group_id || !myGroup.current || e.practical_group_id === myGroup.current.id,
  );
  const sortExams = (a: ExamRow, b: ExamRow) =>
    EXAM_KIND_ORDER[a.kind] - EXAM_KIND_ORDER[b.kind] || (a.label ?? "").localeCompare(b.label ?? "");

  const groups = (subjects ?? [])
    .map((s) => ({ ...s, exams: rows.filter((e) => e.subject_id === s.id).sort(sortExams) }))
    .filter((s) => s.exams.length > 0);
  const visible = filter ? groups.filter((g) => g.id === filter) : groups;
  const subjectName = new Map((subjects ?? []).map((s) => [s.id, s.name]));

  const upcoming = rows
    .filter((e) => e.starts_at && examWhen(e, APP_TIMEZONE).ymd! >= today)
    .sort((a, b) => a.starts_at!.localeCompare(b.starts_at!))
    .slice(0, 3);

  return (
    <PageTransition>
      <div className="flex flex-col gap-6">
        <PageHeader
          title="Matéria das provas"
          description="O que cai em cada prova, com data e local. Quem publica é a representação, e as datas também ficam na Agenda."
        >
          {staff ? (
            <Button asChild variant="outline" size="sm" className="mt-3 self-start">
              <Link href="/admin/provas/nova">
                <Plus aria-hidden />
                Publicar prova
              </Link>
            </Button>
          ) : null}
        </PageHeader>

        {upcoming.length > 0 && !filter ? (
          <section className="flex flex-col gap-3">
            <SectionHeading title="Próximas provas" />
            <List>
              {upcoming.map((e) => {
                const when = examWhen(e, APP_TIMEZONE);
                const cd = countdown(when, today);
                return (
                  <ListItem
                    key={e.id}
                    href={`#prova-${e.id}`}
                    leading={<ExamTag kind={e.kind} label={e.label} />}
                    title={`${examName(e.kind, e.label)} · ${subjectName.get(e.subject_id) ?? ""}`}
                    subtitle={
                      <span data-numeric>
                        {when.dateLabel}
                        {when.timeLabel ? `, ${when.timeLabel}` : ""}
                      </span>
                    }
                    trailing={cd ? <Badge variant={COUNTDOWN_BADGE[cd.tone]}>{cd.text}</Badge> : null}
                  />
                );
              })}
            </List>
          </section>
        ) : null}

        {groups.length > 1 ? (
          <nav aria-label="Filtrar por matéria" className="-mx-4 -mb-2 overflow-x-auto px-4 [scrollbar-width:none]">
            <ul className="flex gap-2">
              {[{ id: null as string | null, name: "Todas", count: rows.length }, ...groups.map((g) => ({ id: g.id as string | null, name: g.name, count: g.exams.length }))].map(
                (c) => {
                  const active = filter === c.id;
                  return (
                    <li key={c.id ?? "todas"}>
                      <Link
                        href={c.id ? `${base}?materia=${c.id}` : base}
                        replace
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "focus-visible:ring-ring/40 inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm font-semibold whitespace-nowrap transition-colors outline-none focus-visible:ring-[3px]",
                          active ? "border-primary bg-primary text-primary-foreground" : "bg-card text-foreground/80 hover:text-foreground",
                        )}
                      >
                        {c.name}
                        <span data-numeric className={cn("tabular-nums", active ? "text-primary-foreground/80" : "text-muted-foreground")}>
                          {c.count}
                        </span>
                      </Link>
                    </li>
                  );
                },
              )}
            </ul>
          </nav>
        ) : null}

        {visible.length > 0 ? (
          visible.map((g) => (
            <section key={g.id} aria-labelledby={`mat-${g.id}`} className="flex flex-col gap-3">
              <h2 id={`mat-${g.id}`} className="px-1 text-xl leading-tight font-bold tracking-[-0.02em]">
                {g.name}
              </h2>
              <ul className="surface squircle flex flex-col overflow-hidden rounded-2xl">
                {g.exams.map((e) => (
                  <ExamItem key={e.id} e={e} today={today} />
                ))}
              </ul>
            </section>
          ))
        ) : (
          <EmptyState
            icon={<ClipboardList aria-hidden />}
            title="Nenhuma prova publicada ainda"
            description="Quando a representação divulgar a matéria de uma prova, ela aparece aqui, na Agenda e no grupo do WhatsApp."
          />
        )}
      </div>
    </PageTransition>
  );
}
