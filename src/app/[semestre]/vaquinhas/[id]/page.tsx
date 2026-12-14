import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { ChevronLeft, Clock, FileText, History, Receipt, Wallet } from "lucide-react";
import { z } from "zod";

import { PageTransition } from "@/components/brand/page-transition";
import { AddPayer, DeleteExpenseButton, ExpenseForm, FundStatusActions, ParticipantActions } from "@/components/funds/organizer-tools";
import { PayPanel } from "@/components/funds/pay-panel";
import { PixBox } from "@/components/funds/pix-box";
import { Badge } from "@/components/ui/badge";
import { getCurrentProfile, isStaff } from "@/lib/auth/guards";
import { formatDate, timeAgo } from "@/lib/dates";
import { eventText, money, STATE_LABEL, summarize, type PaymentState } from "@/lib/funds";
import { deadlineLabel } from "@/lib/group-buys";
import { buildPixPayload } from "@/lib/pix";
import { expectedAmount } from "@/lib/statement";
import { getSemesterByCode } from "@/lib/semesters";
import { signedUrlsFor } from "@/lib/storage";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Vaquinha" };

const ORDER: Record<PaymentState, number> = { reported: 0, joined: 1, confirmed: 2 };

export default async function VaquinhaPage({ params }: PageProps<"/[semestre]/vaquinhas/[id]">) {
  const { semestre, id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const semester = (await getSemesterByCode(semestre))!;
  const me = (await getCurrentProfile())!;
  const staff = isStaff(me);
  const supabase = await createClient();

  const [{ data: f }, { data: directory }] = await Promise.all([
    supabase
      .from("funds")
      .select(
        "*, organizer:profiles!funds_organizer_id_fkey(full_name, display_name), participants:fund_participants(student_id, status, amount, ref_cents, method, proof_path, note, reported_at, confirmed_at, created_at), expenses:fund_expenses(id, description, amount, receipt_path, spent_on, created_at), events:fund_events(id, actor_id, action, subject_id, amount, detail, created_at)",
      )
      .eq("id", id)
      .maybeSingle(),
    supabase.rpc("get_directory", { p_semester_id: semester.id }),
  ]);
  if (!f) notFound();

  const names = new Map((directory ?? []).map((d) => [d.student_id, d.display_name || d.full_name]));
  const nameOf = (uid: string | null) => (uid ? (uid === me.id ? "Você" : names.get(uid) || "Colega") : "Sistema");
  const now = new Date();
  const open = f.status === "open";
  const late = open && f.deadline !== null && new Date(f.deadline) < now;
  const s = summarize(f.participants, f.expenses);
  const mine = f.participants.find((p) => p.student_id === me.id) ?? null;
  const fmt = (v: number | null) => money(v, f.currency);
  const orgName = f.organizer?.display_name || f.organizer?.full_name || "Representação";
  const base = `/${semestre}/vaquinhas`;

  const files = await signedUrlsFor("funds", [
    ...f.expenses.map((e) => e.receipt_path),
    ...(staff ? f.participants.map((p) => p.proof_path) : [mine?.proof_path]),
  ]);

  // Pix: QR e copia e cola com o valor por pessoa (só reais). Só aparece para quem entrou e
  // ainda não pagou (passo 2) ou para a representação conferir o que a turma vê.
  const needsToPay = open && mine?.status === "joined";
  // Com centavos de identificação, cada aluno vê (e o QR cobra) o valor com os centavos dele.
  const payAmount = needsToPay ? expectedAmount(f, mine?.ref_cents ?? null) : f.amount_per_person;
  const withCents = needsToPay && f.unique_cents && payAmount !== f.amount_per_person;
  let pix: { svg: string; payload: string } | null = null;
  if (open && f.currency === "BRL" && f.pix_key && f.pix_name && (needsToPay || staff)) {
    const payload = buildPixPayload({
      key: f.pix_key,
      name: f.pix_name,
      city: f.pix_city || "Foz do Iguacu",
      amount: payAmount,
      txid: `VAQ${f.id.replace(/-/g, "").slice(0, 12)}`,
    });
    const svg = await QRCode.toString(payload, { type: "svg", margin: 0, errorCorrectionLevel: "M" });
    pix = { svg, payload };
  }

  const pixBox = pix ? (
    <PixBox svg={pix.svg} payload={pix.payload} name={f.pix_name!} amountLabel={payAmount ? fmt(payAmount) : null} otherPayment={f.other_payment} centsNote={withCents} />
  ) : null;
  const payBox =
    pixBox ??
    (f.other_payment ? (
      <p className="surface squircle rounded-2xl px-4 py-3 text-sm whitespace-pre-line">
        <span className="text-muted-foreground block text-xs font-semibold">Como pagar</span>
        {f.other_payment}
      </p>
    ) : null);

  const participants = [...f.participants].sort((a, b) =>
    staff ? ORDER[a.status] - ORDER[b.status] || a.created_at.localeCompare(b.created_at) : nameOf(a.student_id).localeCompare(nameOf(b.student_id), "pt-BR"),
  );
  const inList = new Set(f.participants.map((p) => p.student_id));
  const addable = (directory ?? [])
    .filter((d) => !inList.has(d.student_id))
    .map((d) => ({ id: d.student_id, name: d.display_name || d.full_name }))
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  const expenses = [...f.expenses].sort((a, b) => a.spent_on.localeCompare(b.spent_on) || a.created_at.localeCompare(b.created_at));
  const events = [...f.events].sort((a, b) => b.created_at.localeCompare(a.created_at));
  const progress = f.goal ? Math.min(1, s.raised / f.goal) : null;

  return (
    <PageTransition>
      <div className="flex flex-col gap-5">
        <Link
          href={base}
          className="text-primary focus-visible:ring-ring/40 -ml-1 inline-flex w-fit items-center gap-0.5 rounded-lg text-sm font-semibold outline-none focus-visible:ring-[3px]"
        >
          <ChevronLeft className="size-4" aria-hidden /> Vaquinhas
        </Link>

        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap gap-1.5">
            {open && !late ? <Badge variant="success">Aberta</Badge> : null}
            {late ? <Badge variant="warning">Prazo passou</Badge> : null}
            {f.status === "closed" ? <Badge variant="muted">Encerrada</Badge> : null}
            {f.status === "canceled" ? <Badge variant="danger">Cancelada</Badge> : null}
          </div>
          <h1 className="text-[1.75rem] leading-[1.15] font-extrabold tracking-[-0.03em] text-balance">{f.title}</h1>
          <p data-numeric className="text-primary text-2xl font-extrabold">
            {f.amount_per_person ? (
              <>
                {fmt(f.amount_per_person)} <span className="text-muted-foreground text-sm font-semibold">por pessoa</span>
              </>
            ) : (
              "Valor livre"
            )}
          </p>
          <p className="text-muted-foreground text-sm">
            Organiza: {f.organizer_id === me.id ? "você" : orgName}
            {open && f.deadline ? (
              <>
                {" · "}
                <Clock className="inline size-3.5 align-[-2px]" aria-hidden /> {deadlineLabel(f.deadline, now)}
              </>
            ) : null}
          </p>
        </div>
        {f.description ? <p className="text-foreground/90 whitespace-pre-line text-pretty">{f.description}</p> : null}

        <PayPanel
          fundId={f.id}
          userId={me.id}
          mine={mine ? { status: mine.status, amount: mine.amount, method: mine.method, note: mine.note } : null}
          open={open}
          freeAmount={f.amount_per_person === null}
          currency={f.currency}
          hasPix={Boolean(f.pix_key)}
          proofUrl={mine?.proof_path ? (files[mine.proof_path] ?? null) : null}
          payBox={needsToPay ? payBox : null}
        />

        {/* Prestação de contas: sempre visível para a turma aprovada. */}
        <section aria-labelledby="contas" className="surface squircle flex flex-col gap-4 rounded-3xl p-5">
          <h2 id="contas" className="flex items-center gap-2 text-lg font-bold tracking-[-0.02em]">
            <Wallet className="text-primary size-5" aria-hidden /> Prestação de contas
          </h2>
          <dl className="grid grid-cols-3 gap-2 text-center">
            <div className="bg-success/10 rounded-2xl px-2 py-3">
              <dt className="text-muted-foreground text-xs font-semibold">Arrecadado</dt>
              <dd data-numeric className="text-success text-lg font-extrabold">{fmt(s.raised)}</dd>
            </div>
            <div className="bg-muted rounded-2xl px-2 py-3">
              <dt className="text-muted-foreground text-xs font-semibold">Gasto</dt>
              <dd data-numeric className="text-lg font-extrabold">{fmt(s.spent)}</dd>
            </div>
            <div className={s.balance < 0 ? "bg-destructive/10 rounded-2xl px-2 py-3" : "bg-primary/10 rounded-2xl px-2 py-3"}>
              <dt className="text-muted-foreground text-xs font-semibold">{f.status === "open" ? "Saldo" : "Troco"}</dt>
              <dd data-numeric className={s.balance < 0 ? "text-destructive text-lg font-extrabold" : "text-primary text-lg font-extrabold"}>
                {fmt(s.balance)}
              </dd>
            </div>
          </dl>
          {progress !== null ? (
            <div className="flex flex-col gap-1">
              <div
                role="progressbar"
                aria-label="Arrecadado da meta"
                aria-valuemin={0}
                aria-valuemax={f.goal ?? 0}
                aria-valuenow={s.raised}
                className="bg-muted h-2 overflow-hidden rounded-full"
              >
                <span className={progress >= 1 ? "bg-success block h-full" : "bg-primary block h-full"} style={{ width: `${Math.max(3, progress * 100)}%` }} />
              </div>
              <p data-numeric className="text-muted-foreground text-xs">
                Meta: {fmt(f.goal)} ({Math.round(progress * 100)}%)
              </p>
            </div>
          ) : null}
          <p className="text-muted-foreground text-sm">
            <span data-numeric className="text-foreground font-semibold">{s.confirmedCount}</span> pagaram ·{" "}
            <span data-numeric className="text-foreground font-semibold">{s.reportedCount}</span> conferindo ·{" "}
            <span data-numeric className="text-foreground font-semibold">{s.pendingCount}</span> faltam
          </p>
          <p className="text-muted-foreground text-xs text-pretty">
            Só conta como arrecadado o que quem organiza confirmou. O dinheiro não passa pelo portal.{" "}
            <Link href={`/${semestre}/contas`} className="text-primary font-semibold underline-offset-2 hover:underline">
              Ver as contas da turma
            </Link>
          </p>
          {f.closed_note ? (
            <p className="bg-card rounded-2xl border px-4 py-3 text-sm whitespace-pre-line">
              <span className="text-muted-foreground block text-xs font-semibold">{f.status === "canceled" ? "Motivo do cancelamento" : "Recado de encerramento"}</span>
              {f.closed_note}
            </p>
          ) : null}
        </section>

        {staff ? (
          <section className="flex flex-col gap-3">
            <h2 className="text-lg font-bold tracking-[-0.02em]">Só para a representação</h2>
            <FundStatusActions
              id={f.id}
              status={f.status}
              editHref={`${base}/${f.id}/editar`}
              listHref={base}
              canDelete={s.confirmedCount === 0}
            />
            {f.status !== "canceled" ? <AddPayer fundId={f.id} people={addable} freeAmount={f.amount_per_person === null} /> : null}
            {open && !needsToPay && payBox ? (
              <details className="group">
                <summary className="text-muted-foreground hover:text-foreground flex min-h-11 cursor-pointer list-none items-center text-sm font-semibold">
                  Ver o pagamento como a turma vê
                </summary>
                <div className="mt-2">{payBox}</div>
              </details>
            ) : null}
          </section>
        ) : null}

        <section aria-labelledby="lista" className="flex flex-col gap-3">
          <h2 id="lista" className="text-lg font-bold tracking-[-0.02em]">
            Quem participa ({participants.length})
          </h2>
          {participants.length ? (
            <ul className="bg-card divide-y rounded-2xl border">
              {participants.map((p) => {
                const name = nameOf(p.student_id);
                const proof = staff && p.proof_path ? files[p.proof_path] : null;
                return (
                  <li key={p.student_id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 text-sm">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{name}</span>
                      {staff && f.unique_cents && p.status !== "confirmed" && p.ref_cents ? (
                        <span data-numeric className="text-muted-foreground block text-xs">
                          Deve pagar {fmt(expectedAmount(f, p.ref_cents))}
                        </span>
                      ) : null}
                      {staff && (p.note || p.method || proof) ? (
                        <span className="text-muted-foreground flex flex-wrap gap-x-2 text-xs">
                          {p.amount && p.status !== "joined" ? <span data-numeric>{fmt(p.amount)}</span> : null}
                          {p.method ? <span>{p.method === "pix" ? "Pix" : "Outra forma"}</span> : null}
                          {proof ? (
                            <a href={proof} target="_blank" rel="noopener noreferrer" className="text-primary inline-flex items-center gap-0.5 font-semibold underline-offset-2 hover:underline">
                              <FileText className="size-3" aria-hidden /> comprovante
                            </a>
                          ) : null}
                          {p.note ? <span className="truncate">“{p.note}”</span> : null}
                        </span>
                      ) : null}
                    </span>
                    {/* Para colegas, quem ainda não pagou aparece só como "Participando" (sem expor). */}
                    <Badge variant={p.status === "confirmed" ? "success" : p.status === "reported" ? "warning" : "muted"}>
                      {staff || p.status !== "joined" ? STATE_LABEL[p.status] : "Participando"}
                    </Badge>
                    {staff && f.status !== "canceled" ? (
                      <ParticipantActions
                        fundId={f.id}
                        studentId={p.student_id}
                        name={name}
                        status={p.status}
                        needsAmount={f.amount_per_person === null && !p.amount}
                      />
                    ) : null}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-muted-foreground text-sm">Ninguém entrou ainda.</p>
          )}
        </section>

        <section aria-labelledby="gastos" className="flex flex-col gap-3">
          <h2 id="gastos" className="flex items-center gap-2 text-lg font-bold tracking-[-0.02em]">
            <Receipt className="text-primary size-5" aria-hidden /> Gastos ({expenses.length})
          </h2>
          {expenses.length ? (
            <ul className="bg-card divide-y rounded-2xl border">
              {expenses.map((e) => {
                const receipt = e.receipt_path ? files[e.receipt_path] : null;
                return (
                  <li key={e.id} className="flex items-center gap-3 px-4 py-3 text-sm">
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">{e.description}</span>
                      <span className="text-muted-foreground flex gap-2 text-xs">
                        <span>{formatDate(e.spent_on)}</span>
                        {receipt ? (
                          <a href={receipt} target="_blank" rel="noopener noreferrer" className="text-primary font-semibold underline-offset-2 hover:underline">
                            ver nota
                          </a>
                        ) : (
                          <span>sem nota</span>
                        )}
                      </span>
                    </span>
                    <span data-numeric className="shrink-0 font-bold">{fmt(e.amount)}</span>
                    {staff ? <DeleteExpenseButton id={e.id} label={e.description} /> : null}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-muted-foreground text-sm">Nenhum gasto lançado ainda.</p>
          )}
          {staff && f.status !== "canceled" ? <ExpenseForm fundId={f.id} userId={me.id} /> : null}
        </section>

        <details className="group">
          <summary className="text-muted-foreground hover:text-foreground flex cursor-pointer list-none items-center gap-2 text-sm font-semibold">
            <History className="size-4" aria-hidden /> Histórico de alterações ({events.length})
          </summary>
          <ol className="mt-3 flex flex-col gap-2 border-l pl-4">
            {events.map((ev) => (
              <li key={ev.id} className="text-sm">
                <span>{eventText(ev.action, nameOf(ev.actor_id), ev.subject_id ? nameOf(ev.subject_id) : null)}</span>
                {ev.amount !== null && ev.action !== "left" && ev.action !== "removed" ? (
                  <span data-numeric className="text-muted-foreground"> · {fmt(ev.amount)}</span>
                ) : null}
                {ev.detail && ev.action.startsWith("expense") ? <span className="text-muted-foreground"> · {ev.detail}</span> : null}
                <span className="text-muted-foreground block text-xs">{timeAgo(ev.created_at, now)}</span>
              </li>
            ))}
          </ol>
        </details>
      </div>
    </PageTransition>
  );
}
