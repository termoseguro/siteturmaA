import type { Metadata } from "next";

import { CrushReviewActions } from "@/components/crush/review-actions";
import { Badge } from "@/components/ui/badge";
import { requireStaff } from "@/lib/auth/guards";
import { timeAgo } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Crush secreto: denúncias" };

export default async function AdminCrushPage() {
  await requireStaff();
  const supabase = await createClient();
  // A representação vê denúncias e suspensões, nunca as cutucadas (o banco não deixa).
  const [{ data: reports }, { data: suspended }] = await Promise.all([
    supabase
      .from("crush_reports")
      .select(
        "id, reported_id, reason, status, created_at, reporter:profiles!crush_reports_reporter_id_fkey(full_name, display_name), reported:profiles!crush_reports_reported_id_fkey(full_name, display_name)",
      )
      .order("created_at", { ascending: false })
      .limit(200),
    supabase.from("crush_profiles").select("student_id").not("suspended_at", "is", null),
  ]);
  const suspendedIds = new Set((suspended ?? []).map((s) => s.student_id));
  const groups = new Map<string, NonNullable<typeof reports>>();
  for (const r of reports ?? []) groups.set(r.reported_id, [...(groups.get(r.reported_id) ?? []), r]);
  const now = new Date();
  const sorted = [...groups.entries()].sort(
    ([a, ra], [b, rb]) =>
      Number(suspendedIds.has(b)) - Number(suspendedIds.has(a)) ||
      rb.filter((r) => r.status === "new").length - ra.filter((r) => r.status === "new").length,
  );

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold tracking-[-0.02em]">Crush secreto: denúncias</h1>
        <p className="text-muted-foreground text-sm text-pretty">
          Quem recebe 3 denúncias de pessoas diferentes sai do crush até vocês revisarem. Cutucadas e matches são secretos: nem a
          representação vê.
        </p>
      </header>
      {sorted.length ? (
        <ul className="flex flex-col gap-3">
          {sorted.map(([reportedId, list]) => {
            const name = list[0].reported?.display_name || list[0].reported?.full_name || "Aluno";
            const open = list.filter((r) => r.status === "new");
            const isSuspended = suspendedIds.has(reportedId);
            return (
              <li key={reportedId} className="bg-card flex flex-col gap-3 rounded-2xl border p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="flex-1 font-semibold">{name}</span>
                  {isSuspended ? <Badge variant="danger">Suspenso do crush</Badge> : null}
                  <Badge variant={open.length ? "warning" : "muted"}>
                    {open.length} {open.length === 1 ? "denúncia nova" : "denúncias novas"}
                  </Badge>
                </div>
                <ul className="flex flex-col gap-2 text-sm">
                  {list.map((r) => (
                    <li key={r.id} className={r.status === "new" ? "" : "opacity-60"}>
                      <p className="whitespace-pre-line">“{r.reason}”</p>
                      <p className="text-muted-foreground text-xs">
                        por {r.reporter?.display_name || r.reporter?.full_name || "aluno"} · {timeAgo(r.created_at, now)}
                        {r.status === "reviewed" ? " · revisada" : ""}
                      </p>
                    </li>
                  ))}
                </ul>
                {open.length || isSuspended ? <CrushReviewActions reportedId={reportedId} suspended={isSuspended} /> : null}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-muted-foreground text-sm">Nenhuma denúncia. Ótimo sinal.</p>
      )}
    </div>
  );
}
