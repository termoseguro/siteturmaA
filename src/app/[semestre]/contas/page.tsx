import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronRight,
  FileCheck2,
  HandCoins,
  Landmark,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

import { HeroCard, HeroInset } from "@/components/brand/hero-card";
import { PageHeader } from "@/components/brand/page-header";
import { PageTransition } from "@/components/brand/page-transition";
import { QUICK_ACTION_TONES } from "@/components/brand/quick-action";
import { SectionHeading } from "@/components/brand/section-heading";
import { CashEntryForm, VoidEntryButton } from "@/components/cash/cash-tools";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getCurrentProfile, isStaff } from "@/lib/auth/guards";
import { cashTotals, categoryOf, dayLabel, monthLabel } from "@/lib/cash";
import { money, summarize } from "@/lib/funds";
import { getSemesterByCode } from "@/lib/semesters";
import { signedUrlsFor } from "@/lib/storage";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Prestação de contas" };

export default async function ContasPage({ params }: PageProps<"/[semestre]/contas">) {
  const { semestre } = await params;
  const semester = (await getSemesterByCode(semestre))!;
  const me = (await getCurrentProfile())!;
  const staff = isStaff(me);
  const supabase = await createClient();

  const [{ data: entries }, { data: funds }, { data: directory }, pending] = await Promise.all([
    supabase
      .from("cash_entries")
      .select("id, direction, amount, currency, description, category, occurred_on, receipt_path, fund_id, created_by, created_at, voided_at, void_reason")
      .order("occurred_on", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(500),
    supabase
      .from("funds")
      .select("id, title, currency, status, created_at, semester:semesters(code), participants:fund_participants(status, amount), expenses:fund_expenses(amount)")
      .neq("status", "canceled")
      .order("created_at", { ascending: false })
      .limit(100),
    supabase.rpc("get_directory", { p_semester_id: semester.id }),
    staff
      ? supabase.from("bank_statement_lines").select("id", { count: "exact", head: true }).eq("status", "pending")
      : Promise.resolve({ count: 0 }),
  ]);

  const list = entries ?? [];
  const fundList = funds ?? [];
  const totals = cashTotals(list);
  const [mainCurrency, main] = totals[0];
  const others = totals.slice(1);
  const names = new Map((directory ?? []).map((d) => [d.student_id, d.display_name || d.full_name]));
  const fundTitle = new Map(fundList.map((f) => [f.id, f.title]));
  const files = await signedUrlsFor(
    "funds",
    list.map((e) => e.receipt_path),
  );
  const withReceipt = list.filter((e) => !e.voided_at && e.receipt_path).length;
  const active = list.filter((e) => !e.voided_at).length;

  // Vaquinhas: o que cada uma arrecadou (só confirmado) e gastou.
  const fundRows = fundList.map((f) => ({ ...f, s: summarize(f.participants, f.expenses) }));
  const fundTotals = new Map<string, { raised: number; spent: number }>();
  for (const f of fundRows) {
    const t = fundTotals.get(f.currency) ?? { raised: 0, spent: 0 };
    t.raised += f.s.raised;
    t.spent += f.s.spent;
    fundTotals.set(f.currency, t);
  }

  // Agrupa por mês.
  const months: { label: string; items: typeof list }[] = [];
  for (const e of list) {
    const label = monthLabel(e.occurred_on);
    const last = months.at(-1);
    if (last?.label === label) last.items.push(e);
    else months.push({ label, items: [e] });
  }

  return (
    <PageTransition>
      <div className="flex flex-col gap-6">
        <PageHeader
          title="Prestação de contas"
          description="Tudo o que entrou e saiu do dinheiro da turma, com comprovante. Qualquer colega pode conferir."
        />

        <HeroCard className="flex flex-col gap-4 p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-white/85">
            <Landmark className="size-4" aria-hidden /> Caixa da turma
          </div>
          <div>
            <p className="text-sm text-white/80">Saldo hoje</p>
            <p data-numeric className="text-[2.6rem] leading-none font-extrabold tracking-[-0.04em]">
              {money(main.balance, mainCurrency) || money(0, mainCurrency)}
            </p>
            {others.length ? (
              <p data-numeric className="mt-1.5 text-sm text-white/85">
                + {others.map(([c, t]) => money(t.balance, c)).join(" · ")}
              </p>
            ) : null}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <HeroInset className="flex flex-col gap-0.5 px-3.5 py-3">
              <span className="flex items-center gap-1 text-xs font-semibold text-white/80">
                <ArrowDownLeft className="size-3.5" aria-hidden /> Entrou
              </span>
              <span data-numeric className="text-lg font-extrabold">
                {money(main.in, mainCurrency) || money(0, mainCurrency)}
              </span>
            </HeroInset>
            <HeroInset className="flex flex-col gap-0.5 px-3.5 py-3">
              <span className="flex items-center gap-1 text-xs font-semibold text-white/80">
                <ArrowUpRight className="size-3.5" aria-hidden /> Saiu
              </span>
              <span data-numeric className="text-lg font-extrabold">
                {money(main.out, mainCurrency) || money(0, mainCurrency)}
              </span>
            </HeroInset>
          </div>
          {active ? (
            <p className="flex items-center gap-1.5 text-xs text-white/85">
              <FileCheck2 className="size-3.5" aria-hidden />
              <span data-numeric>
                {withReceipt} de {active}
              </span>{" "}
              lançamentos com comprovante
            </p>
          ) : null}
        </HeroCard>

        {staff ? (
          <section className="flex flex-col gap-3" aria-label="Ferramentas da representação">
            <div className="flex flex-wrap gap-2">
              <Button asChild variant="outline">
                <Link href={`/${semestre}/contas/extrato`}>
                  <Landmark aria-hidden /> Conferir extrato
                  {pending.count ? (
                    <Badge variant="highlight" className="ml-0.5">
                      {pending.count}
                    </Badge>
                  ) : null}
                </Link>
              </Button>
            </div>
            <CashEntryForm userId={me.id} funds={fundList.map((f) => ({ id: f.id, title: f.title }))} />
          </section>
        ) : null}

        <section className="flex flex-col gap-4" aria-label="Movimentações do caixa">
          <SectionHeading title="Movimentações do caixa" />
          {months.length ? (
            months.map((m) => (
              <div key={m.label} className="flex flex-col gap-2">
                <h3 className="text-muted-foreground px-1 text-xs font-bold tracking-wide uppercase">{m.label}</h3>
                <ul className="bg-card divide-y overflow-hidden rounded-2xl border">
                  {m.items.map((e) => {
                    const cat = categoryOf(e.category);
                    const incoming = e.direction === "in";
                    const receipt = e.receipt_path ? files[e.receipt_path] : null;
                    const voided = Boolean(e.voided_at);
                    return (
                      <li key={e.id} className={cn("flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3", voided && "bg-muted/40")}>
                        <span
                          className={cn(
                            "squircle grid size-10 shrink-0 place-items-center rounded-xl bg-linear-to-br text-white",
                            voided ? "from-muted-foreground/50 to-muted-foreground/40" : QUICK_ACTION_TONES[cat.tone],
                          )}
                        >
                          {incoming ? <ArrowDownLeft className="size-5" aria-hidden /> : <ArrowUpRight className="size-5" aria-hidden />}
                        </span>
                        <span className="flex min-w-0 flex-1 flex-col">
                          <span className={cn("leading-snug font-semibold", voided && "text-muted-foreground line-through")}>{e.description}</span>
                          <span className="text-muted-foreground text-xs">
                            {[
                              dayLabel(e.occurred_on),
                              cat.label.replace(/ \(.*\)$/, ""),
                              e.fund_id ? fundTitle.get(e.fund_id) : null,
                              staff && e.created_by ? `lançou: ${e.created_by === me.id ? "você" : names.get(e.created_by) || "representação"}` : null,
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                            {" · "}
                            {receipt ? (
                              <a href={receipt} target="_blank" rel="noopener noreferrer" className="text-primary font-semibold underline-offset-2 hover:underline">
                                ver comprovante
                              </a>
                            ) : (
                              <span>sem comprovante</span>
                            )}
                          </span>
                          {voided ? (
                            <span className="text-destructive mt-0.5 text-xs font-medium">Anulado: {e.void_reason}</span>
                          ) : null}
                        </span>
                        <span
                          data-numeric
                          className={cn(
                            "shrink-0 text-right font-extrabold",
                            voided ? "text-muted-foreground line-through" : incoming ? "text-success" : "text-foreground",
                          )}
                        >
                          {incoming ? "+ " : "− "}
                          {money(e.amount, e.currency)}
                        </span>
                        {staff && !voided ? <VoidEntryButton id={e.id} label={e.description} /> : null}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))
          ) : (
            <div className="bg-brand-soft squircle flex flex-col items-center gap-2 rounded-3xl px-6 py-9 text-center">
              <span className="bg-card text-primary grid size-14 place-items-center rounded-full">
                <Sparkles className="size-6" aria-hidden />
              </span>
              <p className="font-bold text-balance">O caixa ainda está zerado</p>
              <p className="text-muted-foreground max-w-xs text-sm text-pretty">
                {staff
                  ? "Lance a primeira entrada (um troco de vaquinha, um patrocínio) e ela aparece aqui para a turma."
                  : "Quando a representação lançar a primeira entrada ou saída, ela aparece aqui com o comprovante."}
              </p>
            </div>
          )}
        </section>

        <section className="flex flex-col gap-3" aria-label="Vaquinhas">
          <SectionHeading title="Vaquinhas" href={`/${semestre}/vaquinhas`} linkLabel="Ver todas" />
          {fundRows.length ? (
            <>
              <div className="flex flex-wrap gap-2">
                {[...fundTotals.entries()].map(([c, t]) => (
                  <p key={c} className="bg-success/12 rounded-full px-3 py-1.5 text-sm">
                    <span className="text-muted-foreground">Arrecadado </span>
                    <span data-numeric className="text-success font-extrabold">
                      {money(t.raised, c) || money(0, c)}
                    </span>
                    <span className="text-muted-foreground"> · gasto </span>
                    <span data-numeric className="font-bold">
                      {money(t.spent, c) || money(0, c)}
                    </span>
                  </p>
                ))}
              </div>
              <ul className="bg-card divide-y overflow-hidden rounded-2xl border">
                {fundRows.map((f) => (
                  <li key={f.id}>
                    <Link
                      href={`/${f.semester?.code ?? semestre}/vaquinhas/${f.id}`}
                      className="hover:bg-accent focus-visible:ring-ring/40 flex items-center gap-3 px-4 py-3 outline-none focus-visible:ring-[3px] focus-visible:ring-inset"
                    >
                      <span className="squircle bg-success/12 text-success grid size-10 shrink-0 place-items-center rounded-xl">
                        <HandCoins className="size-5" aria-hidden />
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="truncate font-semibold">{f.title}</span>
                        <span data-numeric className="text-muted-foreground text-xs">
                          {money(f.s.raised, f.currency) || money(0, f.currency)} arrecadado · {money(f.s.spent, f.currency) || money(0, f.currency)} gasto
                          {f.status === "closed" ? " · encerrada" : ""}
                        </span>
                      </span>
                      <span data-numeric className={cn("shrink-0 text-sm font-extrabold", f.s.balance < 0 ? "text-destructive" : "text-primary")}>
                        {money(f.s.balance, f.currency) || money(0, f.currency)}
                      </span>
                      <ChevronRight className="text-muted-foreground size-4 shrink-0" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
              <p className="text-muted-foreground px-1 text-xs">O valor à direita é o saldo de cada vaquinha (arrecadado menos gasto).</p>
            </>
          ) : (
            <p className="text-muted-foreground text-sm">Nenhuma vaquinha ainda.</p>
          )}
        </section>

        <section className="surface squircle flex flex-col gap-3 rounded-3xl p-5" aria-labelledby="regras">
          <h2 id="regras" className="flex items-center gap-2 text-base font-bold tracking-[-0.015em]">
            <ShieldCheck className="text-primary size-5" aria-hidden /> Como a gente garante a transparência
          </h2>
          <ul className="text-foreground/90 flex flex-col gap-2 text-sm text-pretty">
            <li>O dinheiro nunca passa pelo portal. Ele fica na conta de quem a turma escolheu, e aqui fica o registro.</li>
            <li>Só a representação lança, e a turma toda vê cada lançamento com o comprovante.</li>
            <li>Nada é apagado. Um lançamento errado é anulado com o motivo e continua aparecendo, riscado.</li>
            <li>Pagamento de vaquinha só conta depois de conferido no extrato ou pela representação.</li>
          </ul>
        </section>
      </div>
    </PageTransition>
  );
}
