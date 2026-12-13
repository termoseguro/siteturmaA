import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { z } from "zod";

import { PageTransition } from "@/components/brand/page-transition";
import { DemandSteps } from "@/components/demands/demand-steps";
import { SupportButton } from "@/components/demands/support-button";
import { Badge } from "@/components/ui/badge";
import { getCurrentProfile } from "@/lib/auth/guards";
import { formatDateTime } from "@/lib/dates";
import {
  DEMAND_CATEGORY_LABEL,
  DEMAND_ORIGIN_LABEL,
  DEMAND_STATUS_BADGE,
  DEMAND_STATUS_LABEL,
  type DemandStatus,
} from "@/lib/demands";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Pedido à coordenação" };

export default async function DemandaPage({ params }: PageProps<"/[semestre]/demandas/[id]">) {
  const { semestre, id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const me = (await getCurrentProfile())!;
  const supabase = await createClient();
  const [{ data: d }, { data: history }, { data: mySupport }] = await Promise.all([
    supabase
      .from("demands")
      .select("id, title, description, category, origin, status, support_count, response, is_public, created_at")
      .eq("id", id)
      .maybeSingle(),
    supabase.from("demand_status_history").select("id, status, note, changed_at").eq("demand_id", id).order("changed_at", { ascending: false }),
    supabase.from("demand_supports").select("demand_id").eq("demand_id", id).eq("student_id", me.id).maybeSingle(),
  ]);
  if (!d) notFound();
  const status = d.status as DemandStatus;

  return (
    <PageTransition>
      <div className="flex flex-col gap-5">
        <Link
          href={`/${semestre}/demandas`}
          className="text-primary focus-visible:ring-ring/40 -ml-1 inline-flex w-fit items-center gap-0.5 rounded-lg text-sm font-semibold outline-none focus-visible:ring-[3px]"
        >
          <ChevronLeft className="size-4" aria-hidden /> Pedidos
        </Link>
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap gap-1.5">
            <Badge variant={DEMAND_STATUS_BADGE[status]}>{DEMAND_STATUS_LABEL[status]}</Badge>
            <Badge variant="muted">{DEMAND_CATEGORY_LABEL[d.category] ?? "Geral"}</Badge>
            {!d.is_public ? <Badge variant="muted">Em triagem</Badge> : null}
          </div>
          <h1 className="text-[1.75rem] leading-[1.15] font-extrabold tracking-[-0.03em] text-balance">{d.title}</h1>
          <p className="text-muted-foreground text-xs">Origem: {DEMAND_ORIGIN_LABEL[d.origin] ?? "Representação"}</p>
        </div>
        {d.description ? <p className="text-foreground/90 whitespace-pre-line text-pretty">{d.description}</p> : null}
        <div className="surface squircle rounded-2xl p-4">
          <DemandSteps status={status} />
        </div>
        {d.response ? (
          <div className="bg-primary/6 border-primary/15 rounded-2xl border px-4 py-3">
            <p className="text-primary text-xs font-bold">Resposta</p>
            <p className="mt-1 text-sm whitespace-pre-line text-pretty">{d.response}</p>
          </div>
        ) : null}
        {d.is_public ? <SupportButton demandId={d.id} supported={Boolean(mySupport)} count={d.support_count} /> : null}

        {history && history.length > 0 ? (
          <section aria-labelledby="hist" className="flex flex-col gap-3">
            <h2 id="hist" className="text-lg font-bold tracking-[-0.02em]">
              Histórico
            </h2>
            <ol className="border-border ml-2 flex flex-col gap-4 border-l-2 pl-4">
              {history.map((h) => (
                <li key={h.id} className="relative">
                  <span aria-hidden className="bg-primary ring-background absolute top-1.5 -left-[1.4rem] size-2.5 rounded-full ring-4" />
                  <p className="text-sm font-bold">{DEMAND_STATUS_LABEL[h.status as DemandStatus]}</p>
                  <time dateTime={h.changed_at} className="text-muted-foreground text-xs">
                    {formatDateTime(h.changed_at)}
                  </time>
                  {h.note ? <p className="mt-1 text-sm text-pretty">{h.note}</p> : null}
                </li>
              ))}
            </ol>
          </section>
        ) : null}
      </div>
    </PageTransition>
  );
}
