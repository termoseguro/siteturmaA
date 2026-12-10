import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ImportForm } from "@/components/calendar/admin/import-form";
import { Card, CardContent } from "@/components/ui/card";
import { zonedParts } from "@/lib/calendar/dates";
import { duplicateKey } from "@/lib/calendar/import";
import { APP_TIMEZONE } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { calendarHref, resolveAdminSemester } from "../semester";

export const metadata: Metadata = { title: "Importar calendário" };

export default async function ImportPage({ searchParams }: PageProps<"/admin/calendario/importar">) {
  const { semestre } = await searchParams;
  const semester = await resolveAdminSemester(semestre);
  if (!semester) notFound();

  const supabase = await createClient();
  const [{ data: groups }, { data: events }] = await Promise.all([
    supabase.from("practical_groups").select("id, name").eq("semester_id", semester.id).order("sort_order"),
    supabase.from("calendar_events").select("title, starts_at").eq("semester_id", semester.id).is("canceled_at", null),
  ]);
  const existingKeys = (events ?? []).map((e) => duplicateKey(zonedParts(e.starts_at, APP_TIMEZONE).ymd, e.title));

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-5">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold tracking-[-0.02em]">Importar calendário</h1>
        <p className="text-muted-foreground text-sm text-pretty">
          Cole as datas de {semester.label} de uma vez. Confira a prévia; nada é salvo antes de você confirmar.
        </p>
      </header>
      <Card>
        <CardContent>
          <ImportForm
            semesterId={semester.id}
            semesterStart={semester.starts_on}
            semesterEnd={semester.ends_on}
            groups={groups ?? []}
            existingKeys={existingKeys}
            backHref={calendarHref(semester)}
          />
        </CardContent>
      </Card>
    </div>
  );
}
