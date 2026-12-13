import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Clock, HandCoins, Plus, Users } from "lucide-react";

import { PageHeader } from "@/components/brand/page-header";
import { PageTransition } from "@/components/brand/page-transition";
import { SectionHeading } from "@/components/brand/section-heading";
import { EmptyState } from "@/components/common/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getCurrentProfile, isStaff } from "@/lib/auth/guards";
import { money, summarize } from "@/lib/funds";
import { deadlineLabel } from "@/lib/group-buys";
import { getSemesterByCode } from "@/lib/semesters";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Vaquinhas" };

export default async function VaquinhasPage({ params }: PageProps<"/[semestre]/vaquinhas">) {
  const { semestre } = await params;
  const semester = (await getSemesterByCode(semestre))!;
  const me = (await getCurrentProfile())!;
  const staff = isStaff(me);
  const supabase = await createClient();
  const base = `/${semestre}/vaquinhas`;

  const { data: funds } = await supabase
    .from("funds")
    .select("id, title, amount_per_person, currency, goal, deadline, status, created_at, participants:fund_participants(student_id, status, amount), expenses:fund_expenses(amount)")
    .eq("semester_id", semester.id)
    .order("created_at", { ascending: false })
    .limit(60);
  const list = funds ?? [];
  const open = list.filter((f) => f.status === "open");
  const past = list.filter((f) => f.status !== "open");
  const now = new Date();

  const card = (f: (typeof list)[number]) => {
    const s = summarize(f.participants, f.expenses);
    const mine = f.participants.find((p) => p.student_id === me.id);
    const progress = f.goal ? Math.min(1, s.raised / f.goal) : null;
    const owes = mine?.status === "joined" && f.status === "open";
    const badges = [
      mine?.status === "confirmed" ? <Badge key="pago" variant="success">Você pagou</Badge> : null,
      mine?.status === "reported" ? <Badge key="conf" variant="warning">Conferindo seu pagamento</Badge> : null,
      f.status === "closed" ? <Badge key="enc" variant="muted">Encerrada</Badge> : null,
      f.status === "canceled" ? <Badge key="canc" variant="danger">Cancelada</Badge> : null,
    ].filter(Boolean);
    return (
      <li key={f.id}>
        <Link
          href={`${base}/${f.id}`}
          className="surface squircle pressable focus-visible:ring-ring/40 flex flex-col gap-3 rounded-2xl p-4 outline-none focus-visible:ring-[3px]"
        >
          <span className="flex gap-3">
            <span className="squircle bg-success/12 text-success grid size-12 shrink-0 place-items-center rounded-2xl">
              <HandCoins className="size-6" aria-hidden />
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="line-clamp-2 leading-snug font-bold">{f.title}</span>
              {badges.length ? <span className="flex flex-wrap gap-1.5">{badges}</span> : null}
              <span className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs">
                {f.amount_per_person ? (
                  <span data-numeric className="text-primary text-sm font-extrabold">
                    {money(f.amount_per_person, f.currency)} por pessoa
                  </span>
                ) : (
                  <span className="text-primary text-sm font-bold">Valor livre</span>
                )}
                <span className="inline-flex items-center gap-1">
                  <Users className="size-3" aria-hidden /> <span data-numeric>{s.confirmedCount} de {s.people}</span> pagaram
                </span>
                {f.status === "open" && f.deadline ? (
                  <span className="inline-flex items-center gap-1">
                    <Clock className="size-3" aria-hidden /> {deadlineLabel(f.deadline, now)}
                  </span>
                ) : null}
              </span>
              {progress !== null ? (
                <span className="mt-1 flex items-center gap-2">
                  <span
                    role="progressbar"
                    aria-label="Arrecadado da meta"
                    aria-valuemin={0}
                    aria-valuemax={f.goal ?? 0}
                    aria-valuenow={s.raised}
                    className="bg-muted h-1.5 flex-1 overflow-hidden rounded-full"
                  >
                    <span className={progress >= 1 ? "bg-success block h-full" : "bg-primary block h-full"} style={{ width: `${Math.max(4, progress * 100)}%` }} />
                  </span>
                  <span data-numeric className="text-muted-foreground text-xs">
                    {money(s.raised, f.currency)} de {money(f.goal, f.currency)}
                  </span>
                </span>
              ) : (
                <span data-numeric className="text-muted-foreground text-xs">
                  Arrecadado: {money(s.raised, f.currency)}
                </span>
              )}
            </span>
          </span>
          {owes ? (
            <span className="bg-highlight/12 text-foreground flex min-h-10 items-center justify-between gap-2 rounded-xl px-3 text-sm font-semibold">
              Você ainda não pagou
              <ChevronRight className="text-highlight size-4 shrink-0" aria-hidden />
            </span>
          ) : null}
        </Link>
      </li>
    );
  };

  return (
    <PageTransition>
      <div className="flex flex-col gap-6">
        <PageHeader title="Vaquinhas" description="Presente de professor, formatura, evento: paga, avisa aqui e acompanha a prestação de contas. Sem lista no grupo.">
          {staff ? (
            <Button asChild variant="brand" className="mt-3 self-start">
              <Link href={`${base}/nova`}>
                <Plus aria-hidden /> Abrir vaquinha
              </Link>
            </Button>
          ) : null}
        </PageHeader>

        {open.length > 0 ? (
          <ul className="flex flex-col gap-3">{open.map(card)}</ul>
        ) : (
          <EmptyState
            icon={<HandCoins aria-hidden />}
            title="Nenhuma vaquinha aberta"
            description={staff ? "Abra a primeira: valor, chave Pix e prazo. A turma paga e avisa por aqui." : "Quando a representação abrir uma vaquinha, ela aparece aqui."}
          />
        )}

        {past.length > 0 ? (
          <section className="flex flex-col gap-3">
            <SectionHeading title="Encerradas" />
            <ul className="flex flex-col gap-3">{past.map(card)}</ul>
          </section>
        ) : null}
      </div>
    </PageTransition>
  );
}
