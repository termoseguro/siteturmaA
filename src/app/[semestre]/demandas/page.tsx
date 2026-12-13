import type { Metadata } from "next";
import Link from "next/link";
import { ClipboardList, Hourglass } from "lucide-react";

import { PageHeader } from "@/components/brand/page-header";
import { PageTransition } from "@/components/brand/page-transition";
import { SectionHeading } from "@/components/brand/section-heading";
import { EmptyState } from "@/components/common/empty-state";
import { DemandSteps } from "@/components/demands/demand-steps";
import { ProposeForm } from "@/components/demands/propose-form";
import { SupportButton } from "@/components/demands/support-button";
import { Badge } from "@/components/ui/badge";
import { getCurrentProfile } from "@/lib/auth/guards";
import { formatDate } from "@/lib/dates";
import { DEMAND_CATEGORY_LABEL, type DemandStatus } from "@/lib/demands";
import { getSemesterByCode } from "@/lib/semesters";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Pedidos à coordenação" };

const FILTERS = [
  { key: "abertas", label: "Em andamento" },
  { key: "resolvidas", label: "Resolvidas" },
  { key: "todas", label: "Todas" },
] as const;

export default async function DemandasPage({ params, searchParams }: PageProps<"/[semestre]/demandas">) {
  const { semestre } = await params;
  const sp = await searchParams;
  const filter = FILTERS.some((f) => f.key === sp.ver) ? (sp.ver as (typeof FILTERS)[number]["key"]) : "abertas";
  const semester = (await getSemesterByCode(semestre))!;
  const me = (await getCurrentProfile())!;
  const supabase = await createClient();
  const base = `/${semestre}/demandas`;

  let query = supabase
    .from("demands")
    .select("id, title, description, category, status, support_count, response, updated_at, created_at")
    .eq("semester_id", semester.id)
    .eq("is_public", true)
    .order("support_count", { ascending: false })
    .order("updated_at", { ascending: false });
  if (filter === "abertas") query = query.in("status", ["enviado_coordenacao", "em_analise"]);
  if (filter === "resolvidas") query = query.in("status", ["resolvido", "recusado"]);

  const [{ data: demands }, { data: all }, { data: mine }, { data: supports }] = await Promise.all([
    query,
    supabase.from("demands").select("status").eq("semester_id", semester.id).eq("is_public", true),
    supabase
      .from("demands")
      .select("id, title, created_at")
      .eq("created_by", me.id)
      .eq("is_public", false)
      .order("created_at", { ascending: false }),
    supabase.from("demand_supports").select("demand_id").eq("student_id", me.id),
  ]);
  const supported = new Set((supports ?? []).map((s) => s.demand_id));
  const counts = { abertas: 0, resolvido: 0, recusado: 0 };
  for (const d of all ?? []) {
    if (d.status === "resolvido") counts.resolvido++;
    else if (d.status === "recusado") counts.recusado++;
    else counts.abertas++;
  }

  return (
    <PageTransition>
      <div className="flex flex-col gap-6">
        <PageHeader
          title="Pedidos à coordenação"
          description="Problemas da turma que a representação levou à coordenação. Veja em que pé estão e apoie com “Eu também”."
        />

        <dl className="grid grid-cols-3 gap-2">
          {[
            { label: "Em andamento", value: counts.abertas, tone: "text-warning" },
            { label: "Resolvidas", value: counts.resolvido, tone: "text-success" },
            { label: "Recusadas", value: counts.recusado, tone: "text-muted-foreground" },
          ].map((s) => (
            <div key={s.label} className="surface squircle flex flex-col items-center rounded-2xl px-2 py-3 text-center">
              <dd data-numeric className={cn("text-2xl font-extrabold tracking-[-0.03em]", s.tone)}>
                {s.value}
              </dd>
              <dt className="text-muted-foreground text-xs font-semibold">{s.label}</dt>
            </div>
          ))}
        </dl>

        <ProposeForm />

        <nav aria-label="Filtrar pedidos" className="bg-muted grid grid-cols-3 gap-1 rounded-2xl p-1">
          {FILTERS.map((f) => (
            <Link
              key={f.key}
              href={f.key === "abertas" ? base : `${base}?ver=${f.key}`}
              aria-current={filter === f.key ? "page" : undefined}
              className={cn(
                "focus-visible:ring-ring/40 flex min-h-10 items-center justify-center rounded-xl text-sm font-semibold transition-colors outline-none focus-visible:ring-[3px]",
                filter === f.key ? "bg-card text-foreground shadow-card" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {f.label}
            </Link>
          ))}
        </nav>

        {demands && demands.length > 0 ? (
          <ul className="flex flex-col gap-3">
            {demands.map((d) => (
              <li key={d.id} className="squircle bg-card shadow-card flex flex-col gap-4 rounded-3xl border p-4">
                <div className="flex flex-col gap-1">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-muted-foreground font-semibold">{DEMAND_CATEGORY_LABEL[d.category] ?? "Geral"}</span>
                    <span className="text-muted-foreground">· atualizado {formatDate(d.updated_at)}</span>
                  </div>
                  <Link href={`${base}/${d.id}`} className="text-lg leading-snug font-bold tracking-[-0.015em] text-balance hover:underline">
                    {d.title}
                  </Link>
                  {d.description ? <p className="text-muted-foreground line-clamp-2 text-sm">{d.description}</p> : null}
                </div>
                <DemandSteps status={d.status as DemandStatus} />
                {d.response ? (
                  <p className="bg-primary/6 rounded-xl px-3.5 py-2.5 text-sm text-pretty">
                    <span className="text-primary font-bold">Resposta: </span>
                    {d.response}
                  </p>
                ) : null}
                <div className="flex items-center justify-between gap-2">
                  <SupportButton demandId={d.id} supported={supported.has(d.id)} count={d.support_count} />
                  <Link href={`${base}/${d.id}`} className="text-primary text-sm font-semibold underline-offset-4 hover:underline">
                    Histórico
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState
            icon={<ClipboardList aria-hidden />}
            title={filter === "resolvidas" ? "Nada resolvido ainda" : "Nenhum pedido por aqui"}
            description="Quando a representação levar um pedido da turma à coordenação, ele aparece aqui com o andamento."
          />
        )}

        {mine && mine.length > 0 ? (
          <section className="flex flex-col gap-3">
            <SectionHeading title="Suas propostas em análise" icon={<Hourglass aria-hidden />} />
            <ul className="flex flex-col gap-2">
              {mine.map((m) => (
                <li key={m.id} className="bg-card flex items-center gap-3 rounded-2xl border px-4 py-3">
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold">{m.title}</span>
                  <Badge variant="muted">Em triagem</Badge>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

      </div>
    </PageTransition>
  );
}
