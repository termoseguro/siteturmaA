import type { ReactNode } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowDownLeft, ArrowUpRight, CheckCircle2, ChevronLeft, Lightbulb, Sparkles } from "lucide-react";

import { PageHeader } from "@/components/brand/page-header";
import { PageTransition } from "@/components/brand/page-transition";
import { CashEntryForm, IgnoreLineButton, StatementImport, StatementLineActions } from "@/components/cash/cash-tools";
import { Badge } from "@/components/ui/badge";
import { requireStaff } from "@/lib/auth/guards";
import { dayLabel } from "@/lib/cash";
import { money } from "@/lib/funds";
import { getSemesterByCode } from "@/lib/semesters";
import { candidatesFor, expectedAmount, type PaymentCandidate } from "@/lib/statement";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Conferir extrato" };

const STATUS_LABEL: Record<string, string> = {
  matched: "Pagamento confirmado",
  booked: "Lançado no caixa",
  ignored: "Não é da turma",
};

// Só a representação: o extrato tem o nome de quem fez cada Pix.
export default async function ExtratoPage({ params }: PageProps<"/[semestre]/contas/extrato">) {
  const { semestre } = await params;
  const me = await requireStaff();
  const semester = (await getSemesterByCode(semestre))!;
  const supabase = await createClient();

  const [{ data: pending }, { data: done }, { data: open }, { data: directory }] = await Promise.all([
    supabase
      .from("bank_statement_lines")
      .select("id, posted_on, amount, description")
      .eq("status", "pending")
      .order("posted_on", { ascending: false })
      .limit(200),
    supabase
      .from("bank_statement_lines")
      .select("id, posted_on, amount, description, status, matched_fund_id, matched_student_id")
      .neq("status", "pending")
      .order("resolved_at", { ascending: false })
      .limit(40),
    supabase
      .from("funds")
      .select("id, title, amount_per_person, unique_cents, currency, created_at, participants:fund_participants(student_id, status, ref_cents)")
      .neq("status", "canceled")
      .eq("currency", "BRL")
      .not("amount_per_person", "is", null)
      .order("created_at", { ascending: false })
      .limit(60),
    supabase.rpc("get_directory", { p_semester_id: semester.id }),
  ]);

  const names = new Map((directory ?? []).map((d) => [d.student_id, d.display_name || d.full_name]));
  const nameOf = (id: string | null) => (id ? names.get(id) || "Colega" : "");
  const fundTitles = new Map((open ?? []).map((f) => [f.id, f.title]));

  // Quem ainda deve pagar, com o valor exato esperado (centavos de identificação inclusos).
  const owed: PaymentCandidate[] = [];
  for (const f of open ?? []) {
    for (const p of f.participants) {
      if (p.status === "confirmed") continue;
      const expected = expectedAmount(f, p.ref_cents);
      if (expected === null) continue;
      owed.push({
        fundId: f.id,
        fundTitle: f.title,
        studentId: p.student_id,
        studentName: nameOf(p.student_id),
        expected,
        fundCreatedAt: f.created_at,
      });
    }
  }

  const lines = (pending ?? []).map((l) => ({
    ...l,
    candidates: candidatesFor({ amount: l.amount, postedOn: l.posted_on, description: l.description }, owed).slice(0, 8),
  }));
  const matches = lines.filter((l) => l.candidates.length);
  const rest = lines.filter((l) => !l.candidates.length);
  const fundOptions = (open ?? []).map((f) => ({ id: f.id, title: f.title }));

  const lineRow = (l: (typeof lines)[number], children: ReactNode) => {
    const incoming = l.amount > 0;
    return (
      <li key={l.id} className="flex flex-col gap-3 px-4 py-3.5">
        <div className="flex items-center gap-3">
          <span
            className={cn(
              "squircle grid size-10 shrink-0 place-items-center rounded-xl",
              incoming ? "bg-success/12 text-success" : "bg-highlight/12 text-highlight",
            )}
          >
            {incoming ? <ArrowDownLeft className="size-5" aria-hidden /> : <ArrowUpRight className="size-5" aria-hidden />}
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="line-clamp-2 text-sm leading-snug font-semibold break-words">{l.description || "Sem descrição"}</span>
            <span className="text-muted-foreground text-xs">{dayLabel(l.posted_on)}</span>
          </span>
          <span data-numeric className={cn("shrink-0 font-extrabold", incoming ? "text-success" : "text-foreground")}>
            {incoming ? "+ " : "− "}
            {money(Math.abs(l.amount), "BRL")}
          </span>
        </div>
        {children}
      </li>
    );
  };

  const prefillOf = (l: (typeof lines)[number]) => ({
    direction: l.amount > 0 ? ("in" as const) : ("out" as const),
    amount: Math.abs(l.amount).toFixed(2).replace(".", ","),
    occurredOn: l.posted_on,
    description: l.description,
    statementLineId: l.id,
  });

  return (
    <PageTransition>
      <div className="flex flex-col gap-6">
        <Link
          href={`/${semestre}/contas`}
          className="text-primary focus-visible:ring-ring/40 -ml-1 inline-flex w-fit items-center gap-0.5 rounded-lg text-sm font-semibold outline-none focus-visible:ring-[3px]"
        >
          <ChevronLeft className="size-4" aria-hidden /> Prestação de contas
        </Link>
        <PageHeader
          title="Conferir extrato"
          description="Suba o extrato do banco e o portal mostra quem pagou cada vaquinha. O que não for pagamento você lança no caixa ou deixa de lado."
        />

        <StatementImport />

        <aside className="bg-brand-soft squircle flex gap-3 rounded-2xl p-4 text-sm text-pretty">
          <Lightbulb className="text-primary mt-0.5 size-5 shrink-0" aria-hidden />
          <p>
            <strong>Dica:</strong> ligue os <strong>centavos de identificação</strong> ao abrir uma vaquinha. Cada colega paga um valor só dele
            (R$ 50,01, R$ 50,02…), e aqui o portal acerta quem pagou sem você precisar ler nome por nome.
          </p>
        </aside>

        <section className="flex flex-col gap-3" aria-label="Pagamentos encontrados">
          <h2 className="flex items-center gap-2 text-lg font-bold tracking-[-0.02em]">
            <Sparkles className="text-primary size-5" aria-hidden /> Pagamentos encontrados ({matches.length})
          </h2>
          {matches.length ? (
            <ul className="bg-card divide-y overflow-hidden rounded-2xl border">
              {matches.map((l) =>
                lineRow(
                  l,
                  <div className="flex flex-col gap-2 pl-13">
                    <p className="text-sm">
                      {l.candidates.length === 1 ? (
                        <>
                          Parece ser <strong>{l.candidates[0].studentName}</strong> na vaquinha <strong>{l.candidates[0].fundTitle}</strong>.
                        </>
                      ) : (
                        <>{l.candidates.length} pessoas devem esse valor. Escolha quem pagou (o nome no extrato ajuda).</>
                      )}
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <StatementLineActions
                        lineId={l.id}
                        candidates={l.candidates.map((c) => ({ fundId: c.fundId, studentId: c.studentId, label: `${c.studentName} · ${c.fundTitle}` }))}
                      />
                      <IgnoreLineButton lineId={l.id} ignored={false} />
                    </div>
                  </div>,
                ),
              )}
            </ul>
          ) : (
            <p className="text-muted-foreground text-sm">Nenhuma entrada do extrato bate com um pagamento pendente agora.</p>
          )}
        </section>

        <section className="flex flex-col gap-3" aria-label="Outras movimentações">
          <h2 className="text-lg font-bold tracking-[-0.02em]">Outras movimentações ({rest.length})</h2>
          {rest.length ? (
            <ul className="bg-card divide-y overflow-hidden rounded-2xl border">
              {rest.map((l) =>
                lineRow(
                  l,
                  <div className="flex flex-wrap items-start gap-2 pl-13">
                    <CashEntryForm
                      userId={me.id}
                      funds={fundOptions}
                      prefill={prefillOf(l)}
                      buttonLabel="Lançar no caixa"
                      buttonVariant="outline"
                    />
                    <IgnoreLineButton lineId={l.id} ignored={false} />
                  </div>,
                ),
              )}
            </ul>
          ) : (
            <p className="text-muted-foreground text-sm">Nada pendente. Tudo conferido!</p>
          )}
        </section>

        {done?.length ? (
          <details className="group">
            <summary className="text-muted-foreground hover:text-foreground flex min-h-11 cursor-pointer list-none items-center gap-2 text-sm font-semibold">
              <CheckCircle2 className="size-4" aria-hidden /> Já conferidas ({done.length})
            </summary>
            <ul className="bg-card mt-2 divide-y overflow-hidden rounded-2xl border">
              {done.map((l) => (
                <li key={l.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 text-sm">
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate">{l.description || "Sem descrição"}</span>
                    <span className="text-muted-foreground text-xs">
                      {dayLabel(l.posted_on)}
                      {l.status === "matched" && l.matched_student_id
                        ? ` · ${nameOf(l.matched_student_id)}${l.matched_fund_id && fundTitles.get(l.matched_fund_id) ? ` em ${fundTitles.get(l.matched_fund_id)}` : ""}`
                        : ""}
                    </span>
                  </span>
                  <span data-numeric className="shrink-0 font-bold">
                    {money(l.amount, "BRL")}
                  </span>
                  <Badge variant={l.status === "ignored" ? "muted" : "success"}>{STATUS_LABEL[l.status] ?? l.status}</Badge>
                  {l.status === "ignored" ? <IgnoreLineButton lineId={l.id} ignored /> : null}
                </li>
              ))}
            </ul>
          </details>
        ) : null}
      </div>
    </PageTransition>
  );
}
