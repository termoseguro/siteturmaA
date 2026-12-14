import type { Metadata } from "next";
import Link from "next/link";
import { ClipboardList, Plus, TriangleAlert } from "lucide-react";

import { EmptyState } from "@/components/common/empty-state";
import { ExamTag } from "@/components/exams/exam-tag";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { List, ListItem } from "@/components/ui/list";
import { APP_TIMEZONE } from "@/lib/env";
import { EXAM_KIND_ORDER, examName, examWhen } from "@/lib/exams";
import { getActiveSemester } from "@/lib/semesters";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Matéria das provas" };

export default async function AdminProvasPage() {
  const semester = await getActiveSemester();
  if (!semester) {
    return (
      <EmptyState
        icon={<ClipboardList aria-hidden />}
        title="Nenhum semestre ativo"
        description="Ative um semestre em Semestres e grupos para publicar as provas."
      />
    );
  }

  const supabase = await createClient();
  const [{ data: subjects }, { data: exams }, { count: waGroups }] = await Promise.all([
    supabase.from("subjects").select("id, name").eq("semester_id", semester.id).order("name"),
    supabase
      .from("exams")
      .select("id, subject_id, kind, label, starts_at, ends_at, all_day, status, source, content_md, practical_groups(name), exam_files(id)")
      .eq("semester_id", semester.id),
    supabase.from("whatsapp_groups").select("id", { count: "exact", head: true }).eq("semester_id", semester.id).eq("is_active", true),
  ]);

  const bySubject = (subjects ?? [])
    .map((s) => ({
      ...s,
      exams: (exams ?? [])
        .filter((e) => e.subject_id === s.id)
        .sort((a, b) => EXAM_KIND_ORDER[a.kind] - EXAM_KIND_ORDER[b.kind] || (a.label ?? "").localeCompare(b.label ?? "")),
    }))
    .filter((s) => s.exams.length > 0);

  return (
    <div className="flex flex-col gap-5">
      <header className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl leading-tight font-bold tracking-[-0.02em]">Matéria das provas</h1>
          <p className="text-muted-foreground text-sm text-pretty">
            O que cai em cada prova. Publicou com data: entra na Agenda e vai para o grupo do WhatsApp.
          </p>
        </div>
        {subjects?.length ? (
          <Button asChild variant="brand" className="shrink-0">
            <Link href="/admin/provas/nova">
              <Plus aria-hidden />
              Nova prova
            </Link>
          </Button>
        ) : null}
      </header>

      {!waGroups ? (
        <p className="bg-warning/12 text-warning flex items-start gap-2.5 rounded-xl px-3.5 py-3 text-sm text-pretty">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>Nenhum grupo de WhatsApp vinculado a este semestre. As provas aparecem no portal e na Agenda, mas não vão para o grupo.</span>
        </p>
      ) : null}

      {!subjects?.length ? (
        <div className="flex flex-col items-center gap-3">
          <EmptyState
            icon={<ClipboardList aria-hidden />}
            title="Cadastre as matérias primeiro"
            description="Cada prova pertence a uma matéria. Cadastre as matérias do semestre e volte aqui."
          />
          <Button asChild variant="outline">
            <Link href="/admin/materias">Ir para Matérias</Link>
          </Button>
        </div>
      ) : bySubject.length === 0 ? (
        <EmptyState
          icon={<ClipboardList aria-hidden />}
          title="Nenhuma prova publicada"
          description="Quando o professor passar a matéria da P1, publique aqui. Dá para publicar sem data e completar depois."
        />
      ) : (
        bySubject.map((s) => (
          <section key={s.id} aria-labelledby={`adm-${s.id}`} className="flex flex-col gap-2">
            <h2 id={`adm-${s.id}`} className="px-1 text-lg font-bold tracking-[-0.02em]">
              {s.name}
            </h2>
            <List>
              {s.exams.map((e) => {
                const when = examWhen(e, APP_TIMEZONE);
                return (
                  <ListItem
                    key={e.id}
                    href={`/admin/provas/${e.id}`}
                    leading={<ExamTag kind={e.kind} label={e.label} />}
                    title={examName(e.kind, e.label)}
                    subtitle={
                      <>
                        {when.dateLabel ? (
                          <span data-numeric>
                            {when.dateLabel}
                            {when.timeLabel ? `, ${when.timeLabel}` : ""}
                          </span>
                        ) : (
                          <span>Data a definir</span>
                        )}
                        {e.practical_groups ? <span>, só {e.practical_groups.name}</span> : null}
                        {!e.content_md ? <span>, sem matéria ainda</span> : null}
                      </>
                    }
                    trailing={
                      <span className="flex flex-wrap justify-end gap-1">
                        {e.status === "rascunho" ? <Badge variant="muted">Rascunho</Badge> : null}
                        {e.source === "whatsapp" ? <Badge variant="secondary">Pelo WhatsApp</Badge> : null}
                        {e.exam_files.length ? (
                          <Badge variant="outline">
                            {e.exam_files.length} {e.exam_files.length === 1 ? "anexo" : "anexos"}
                          </Badge>
                        ) : null}
                      </span>
                    }
                  />
                );
              })}
            </List>
          </section>
        ))
      )}
    </div>
  );
}
