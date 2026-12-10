import type { Metadata } from "next";

import { SubmitButton } from "@/components/forms/submit-button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { formatDate } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { activateSemester } from "@/server/actions/admin";
import { CreateSemesterForm } from "./forms";
import { GroupManager } from "./group-manager";

export const metadata: Metadata = { title: "Semestres e grupos" };

export default async function SemestresPage() {
  const supabase = await createClient();
  const [{ data: semesters }, { data: members }] = await Promise.all([
    supabase
      .from("semesters")
      .select("id, code, label, starts_on, ends_on, is_active, practical_groups(id, name, sort_order)")
      .order("starts_on", { ascending: false }),
    supabase.from("semester_members").select("practical_group_id").not("practical_group_id", "is", null),
  ]);

  const membersPerGroup = new Map<string, number>();
  for (const m of members ?? []) {
    if (m.practical_group_id) membersPerGroup.set(m.practical_group_id, (membersPerGroup.get(m.practical_group_id) ?? 0) + 1);
  }

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-1">
        <h1 className="font-display text-2xl font-semibold tracking-tight">Semestres e grupos</h1>
        <p className="text-muted-foreground text-sm">
          Cada semestre vira uma página do portal (/1a, /2a…). Os grupos práticos dividem a turma nas aulas de
          laboratório — clique no nome para renomear.
        </p>
      </header>

      {(semesters ?? []).map((s) => (
        <Card key={s.id} className={cn(s.is_active && "border-primary/50 shadow-md")}>
          <CardHeader className="flex-row items-start justify-between gap-3">
            <div className="flex items-start gap-4">
              <span
                className={cn(
                  "flex h-14 min-w-14 items-center justify-center rounded-lg border px-2 font-display text-2xl font-semibold",
                  s.is_active ? "bg-primary text-primary-foreground border-primary" : "bg-muted",
                )}
              >
                {s.code}
              </span>
              <div className="flex flex-col gap-1">
                <p className="flex flex-wrap items-center gap-2 font-display text-lg leading-tight font-semibold">
                  {s.label}
                  {s.is_active ? <Badge>Ativo</Badge> : null}
                </p>
                <p className="text-muted-foreground text-sm">
                  {formatDate(s.starts_on)} a {formatDate(s.ends_on)} · <span className="font-mono">/{s.code}</span>
                </p>
              </div>
            </div>
            {!s.is_active ? (
              <form action={activateSemester}>
                <input type="hidden" name="semester_id" value={s.id} />
                <SubmitButton size="sm" variant="outline" pendingText="Ativando…">
                  Tornar ativo
                </SubmitButton>
              </form>
            ) : null}
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <p className="text-muted-foreground border-t border-dashed pt-4 text-xs font-medium tracking-[0.14em] uppercase">
              Grupos práticos
            </p>
            <GroupManager
              semesterId={s.id}
              groups={[...s.practical_groups]
                .sort((a, b) => a.sort_order - b.sort_order)
                .map((g) => ({ ...g, members: membersPerGroup.get(g.id) ?? 0 }))}
            />
          </CardContent>
        </Card>
      ))}

      <Card id="novo-semestre" className="scroll-mt-32">
        <CardHeader>
          <p className="text-muted-foreground text-xs font-medium tracking-[0.14em] uppercase">Próxima página</p>
          <h2 className="font-display text-lg font-semibold">Novo semestre</h2>
        </CardHeader>
        <CardContent>
          <CreateSemesterForm />
        </CardContent>
      </Card>
    </div>
  );
}
