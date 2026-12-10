import type { Metadata } from "next";
import Link from "next/link";

import { StudentList, type StudentFilter } from "@/components/admin/student-list";
import { STUDENT_ROW_SELECT, toStudentRows } from "@/components/admin/student-rows";
import { getActiveSemester } from "@/lib/semesters";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Alunos" };

const FILTERS = [
  { value: "pending", label: "Pendentes" },
  { value: "approved", label: "Aprovados" },
  { value: "rejected", label: "Recusados" },
] as const satisfies ReadonlyArray<{ value: StudentFilter; label: string }>;

const HEADINGS: Record<StudentFilter, { title: string; lead: string }> = {
  pending: { title: "Na porta da sala", lead: "Confira se é mesmo da turma antes de aprovar." },
  approved: { title: "A turma", lead: "Todo mundo que já tem acesso ao portal." },
  rejected: { title: "Recusados", lead: "Cadastros que não eram da turma. Dá para reverter." },
};

export default async function AlunosPage({ searchParams }: PageProps<"/admin/alunos">) {
  const params = await searchParams;
  const filter: StudentFilter = FILTERS.some((f) => f.value === params.status) ? (params.status as StudentFilter) : "pending";
  const focusId = typeof params.aluno === "string" ? params.aluno : undefined;

  const supabase = await createClient();
  const semester = await getActiveSemester();
  const countOf = (status: StudentFilter) =>
    supabase
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("status", status)
      .not("consent_at", "is", null);

  const [{ data: students }, { data: groups }, ...counts] = await Promise.all([
    supabase
      .from("profiles")
      .select(STUDENT_ROW_SELECT)
      .eq("status", filter)
      .not("consent_at", "is", null)
      .order(filter === "pending" ? "created_at" : "full_name", { ascending: filter !== "pending" }),
    semester
      ? supabase.from("practical_groups").select("id, name").eq("semester_id", semester.id).order("sort_order")
      : Promise.resolve({ data: [] as { id: string; name: string }[] }),
    ...FILTERS.map((f) => countOf(f.value)),
  ]);

  const rows = await toStudentRows(students ?? [], semester?.id ?? null);
  const heading = HEADINGS[filter];

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-1">
        <h1 className="font-display text-2xl font-semibold tracking-tight">{heading.title}</h1>
        <p className="text-muted-foreground text-sm">{heading.lead}</p>
      </header>

      <nav aria-label="Filtrar por situação" className="flex flex-wrap gap-2">
        {FILTERS.map((f, i) => {
          const active = f.value === filter;
          return (
            <Link
              key={f.value}
              href={`/admin/alunos?status=${f.value}`}
              aria-current={active ? "page" : undefined}
              className={cn(
                "inline-flex items-center gap-2 rounded-full border px-3 py-1 text-sm transition-colors",
                active ? "bg-primary text-primary-foreground border-primary" : "text-muted-foreground hover:bg-accent",
              )}
            >
              {f.label}
              <span
                className={cn(
                  "rounded-full px-1.5 text-xs tabular-nums",
                  active ? "bg-primary-foreground/20" : "bg-muted",
                )}
              >
                {counts[i]?.count ?? 0}
              </span>
            </Link>
          );
        })}
      </nav>

      <StudentList
        key={filter}
        rows={rows}
        filter={filter}
        semesterId={semester?.id ?? null}
        groups={groups ?? []}
        focusId={focusId}
      />
    </div>
  );
}
