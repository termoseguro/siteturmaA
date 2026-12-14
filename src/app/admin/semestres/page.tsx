import type { Metadata } from "next";

import { SectionHeading } from "@/components/brand/section-heading";
import { SubmitButton } from "@/components/forms/submit-button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { formatDate } from "@/lib/dates";
import { requireAdmin } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { activateSemester } from "@/server/actions/admin";
import { CreateSemesterForm } from "./forms";
import { GroupManager } from "./group-manager";

export const metadata: Metadata = { title: "Semestres e grupos" };

export default async function SemestresPage() {
  await requireAdmin();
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
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-1">
        <h1 className="text-[1.75rem] leading-[1.15] font-extrabold tracking-[-0.03em]">Semestres e grupos</h1>
        <p className="text-muted-foreground max-w-prose text-[0.95rem] text-pretty">
          Cada semestre vira uma página do portal (/1a, /2a…). Os grupos práticos dividem a turma nas aulas de
          laboratório; toque no nome para renomear.
        </p>
      </header>

      <div className="flex flex-col gap-4">
        {(semesters ?? []).map((s) => (
          <Card key={s.id} className={cn(s.is_active && "ring-primary/40 ring-2")}>
            <CardHeader className="flex-row items-start justify-between gap-3">
              <div className="flex min-w-0 items-start gap-3.5">
                <span
                  className={cn(
                    "squircle flex h-14 min-w-14 items-center justify-center rounded-2xl px-2 text-2xl font-extrabold tracking-[-0.03em]",
                    s.is_active ? "bg-brand shadow-glow text-white" : "bg-muted text-muted-foreground",
                  )}
                >
                  {s.code}
                </span>
                <div className="flex min-w-0 flex-col gap-1">
                  <p className="flex flex-wrap items-center gap-2 text-[1.05rem] leading-tight font-bold tracking-[-0.015em]">
                    {s.label}
                    {s.is_active ? <Badge variant="success">Ativo</Badge> : null}
                  </p>
                  <p className="text-muted-foreground text-sm">
                    {formatDate(s.starts_on)} a {formatDate(s.ends_on)}
                  </p>
                  <p className="text-muted-foreground text-sm">
                    Página <span className="text-foreground font-semibold">/{s.code}</span>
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
            <CardContent className="flex flex-col gap-3 border-t pt-4">
              <h2 className="text-sm font-semibold">Grupos práticos</h2>
              <GroupManager
                semesterId={s.id}
                groups={[...s.practical_groups]
                  .sort((a, b) => a.sort_order - b.sort_order)
                  .map((g) => ({ ...g, members: membersPerGroup.get(g.id) ?? 0 }))}
              />
            </CardContent>
          </Card>
        ))}
      </div>

      <section id="novo-semestre" aria-label="Novo semestre" className="flex scroll-mt-32 flex-col gap-3">
        <SectionHeading title="Novo semestre" />
        <Card>
          <CardContent>
            <CreateSemesterForm />
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
