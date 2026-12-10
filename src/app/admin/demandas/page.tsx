import type { Metadata } from "next";
import { ClipboardList } from "lucide-react";

import { EmptyState } from "@/components/common/empty-state";
import { DemandAdminCard, NewDemand, type AdminDemand } from "@/components/demands/admin/demand-admin-card";
import type { DemandStatus } from "@/lib/demands";
import { getActiveSemester } from "@/lib/semesters";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Demandas" };

export default async function AdminDemandasPage() {
  const supabase = await createClient();
  const semester = await getActiveSemester();
  const { data } = semester
    ? await supabase
        .from("demands")
        .select(
          "id, title, description, category, origin, status, is_public, support_count, response, created_at, author:profiles!demands_created_by_fkey(full_name)",
        )
        .eq("semester_id", semester.id)
        .order("is_public")
        .order("updated_at", { ascending: false })
    : { data: [] };

  const rows: AdminDemand[] = (data ?? []).map((d) => ({
    id: d.id,
    title: d.title,
    description: d.description,
    category: d.category,
    origin: d.origin,
    status: d.status as DemandStatus,
    is_public: d.is_public,
    support_count: d.support_count,
    response: d.response,
    authorName: d.origin === "aluno" ? (d.author?.full_name ?? null) : null,
  }));
  const triage = rows.filter((r) => !r.is_public);
  const published = rows.filter((r) => r.is_public);

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-bold tracking-[-0.02em]">Demandas</h1>
          <p className="text-muted-foreground text-sm text-pretty">
            Propostas dos alunos e da ouvidoria chegam na triagem. Publique, leve à coordenação e atualize o status: a turma
            acompanha em tempo real.
          </p>
        </div>
        <NewDemand />
      </header>

      {triage.length > 0 ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-bold tracking-[-0.02em]">Triagem ({triage.length})</h2>
          <ul className="flex flex-col gap-3">
            {triage.map((d) => (
              <DemandAdminCard key={d.id} demand={d} />
            ))}
          </ul>
        </section>
      ) : null}

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-bold tracking-[-0.02em]">Publicadas ({published.length})</h2>
        {published.length > 0 ? (
          <ul className="flex flex-col gap-3">
            {published.map((d) => (
              <DemandAdminCard key={d.id} demand={d} />
            ))}
          </ul>
        ) : (
          <EmptyState icon={<ClipboardList aria-hidden />} title="Nenhuma demanda publicada" description="Crie a primeira ou publique uma proposta da triagem." />
        )}
      </section>
    </div>
  );
}
