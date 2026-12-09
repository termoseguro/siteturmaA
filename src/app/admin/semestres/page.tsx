import type { Metadata } from "next";
import { Trash2 } from "lucide-react";

import { SubmitButton } from "@/components/forms/submit-button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { activateSemester, removeGroup } from "@/server/actions/admin";
import { AddGroupForm, CreateSemesterForm } from "./forms";

export const metadata: Metadata = { title: "Semestres" };

export default async function SemestresPage() {
  const supabase = await createClient();
  const { data: semesters } = await supabase
    .from("semesters")
    .select("id, code, label, starts_on, ends_on, is_active, practical_groups(id, name, sort_order)")
    .order("starts_on", { ascending: false });

  return (
    <div className="flex flex-col gap-4">
      {(semesters ?? []).map((s) => (
        <Card key={s.id}>
          <CardHeader className="flex-row items-start justify-between gap-2">
            <div className="flex flex-col gap-1">
              <CardTitle className="flex items-center gap-2">
                /{s.code} {s.is_active ? <Badge>Ativo</Badge> : null}
              </CardTitle>
              <p className="text-muted-foreground text-sm">
                {s.label} · {formatDate(s.starts_on)} a {formatDate(s.ends_on)}
              </p>
            </div>
            {!s.is_active ? (
              <form action={activateSemester}>
                <input type="hidden" name="semester_id" value={s.id} />
                <SubmitButton size="sm" variant="outline">
                  Tornar ativo
                </SubmitButton>
              </form>
            ) : null}
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <p className="text-sm font-medium">Grupos práticos</p>
            <ul className="flex flex-wrap gap-2">
              {[...s.practical_groups]
                .sort((a, b) => a.sort_order - b.sort_order)
                .map((g) => (
                  <li key={g.id} className="flex items-center gap-1 rounded-full border py-1 pr-1 pl-3 text-sm">
                    {g.name}
                    <form action={removeGroup}>
                      <input type="hidden" name="group_id" value={g.id} />
                      <button type="submit" className="hover:bg-accent rounded-full p-1" aria-label={`Remover ${g.name}`}>
                        <Trash2 className="size-3.5" aria-hidden />
                      </button>
                    </form>
                  </li>
                ))}
            </ul>
            <AddGroupForm semesterId={s.id} />
          </CardContent>
        </Card>
      ))}

      <Card>
        <CardHeader>
          <CardTitle>Novo semestre</CardTitle>
        </CardHeader>
        <CardContent>
          <CreateSemesterForm />
        </CardContent>
      </Card>
    </div>
  );
}
