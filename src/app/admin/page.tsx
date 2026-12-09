import type { Metadata } from "next";
import Link from "next/link";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getActiveSemester } from "@/lib/semesters";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Painel" };

export default async function AdminHome() {
  const supabase = await createClient();
  const [semester, pending, approved] = await Promise.all([
    getActiveSemester(),
    supabase.from("profiles").select("id", { count: "exact", head: true }).eq("status", "pending").not("consent_at", "is", null),
    supabase.from("profiles").select("id", { count: "exact", head: true }).eq("status", "approved"),
  ]);

  const stats = [
    { label: "Aguardando aprovação", value: pending.count ?? 0, href: "/admin/alunos" },
    { label: "Alunos aprovados", value: approved.count ?? 0, href: "/admin/alunos?status=approved" },
  ];

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardDescription>Semestre ativo</CardDescription>
          <CardTitle>{semester ? semester.label : "Nenhum — ative um em Semestres"}</CardTitle>
        </CardHeader>
      </Card>
      <div className="grid grid-cols-2 gap-3">
        {stats.map((s) => (
          <Link key={s.label} href={s.href}>
            <Card className="hover:bg-accent/50 h-full transition-colors">
              <CardContent className="flex flex-col gap-1">
                <span className="text-3xl font-semibold tabular-nums">{s.value}</span>
                <span className="text-muted-foreground text-sm">{s.label}</span>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
