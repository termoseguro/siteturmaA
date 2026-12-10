import type { Metadata } from "next";
import Link from "next/link";
import { Flag, Inbox, MessageSquareText, ShieldCheck } from "lucide-react";

import { EmptyState } from "@/components/common/empty-state";
import { AnswerForm } from "@/components/contact/admin/answer-form";
import { FeedbackForm } from "@/components/contact/admin/feedback-form";
import { ModerationActions } from "@/components/contact/admin/moderation-actions";
import { Badge } from "@/components/ui/badge";
import { CLASSIFIED_CATEGORY_LABEL } from "@/lib/classifieds";
import { FEEDBACK_CATEGORY_LABEL, FEEDBACK_STATUS_LABEL, QUESTION_TOPIC_LABEL } from "@/lib/contact";
import { formatDate, formatDateTime } from "@/lib/dates";
import { getActiveSemester } from "@/lib/semesters";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Caixa de entrada" };

const TABS = [
  { key: "mensagens", label: "Mensagens", icon: MessageSquareText },
  { key: "ouvidoria", label: "Ouvidoria", icon: ShieldCheck },
  { key: "anuncios", label: "Denúncias", icon: Flag },
] as const;
type Tab = (typeof TABS)[number]["key"];

export default async function AdminContatoPage({ searchParams }: PageProps<"/admin/contato">) {
  const sp = await searchParams;
  const tab: Tab = TABS.some((t) => t.key === sp.aba) ? (sp.aba as Tab) : "mensagens";
  const showAll = sp.todas === "1";
  const supabase = await createClient();
  const semester = await getActiveSemester();

  const [openQuestions, newFeedback, flagged, flaggedPosts] = await Promise.all([
    supabase.from("delegate_questions").select("id", { count: "exact", head: true }).eq("status", "open"),
    supabase.from("feedback_tickets").select("id", { count: "exact", head: true }).eq("status", "new"),
    supabase
      .from("classifieds")
      .select("id", { count: "exact", head: true })
      .or("status.eq.hidden,report_count.gt.0"),
    supabase.from("posts").select("id", { count: "exact", head: true }).or("status.eq.hidden,report_count.gt.0"),
  ]);
  const counts: Record<Tab, number> = {
    mensagens: openQuestions.count ?? 0,
    ouvidoria: newFeedback.count ?? 0,
    anuncios: (flagged.count ?? 0) + (flaggedPosts.count ?? 0),
  };

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold tracking-[-0.02em]">Caixa de entrada</h1>
        <p className="text-muted-foreground text-sm text-pretty">
          Mensagens dos alunos, ouvidoria anônima e denúncias do mural e dos classificados, num lugar só.
        </p>
      </header>

      <nav aria-label="Caixas" className="bg-muted grid grid-cols-3 gap-1 rounded-2xl p-1">
        {TABS.map(({ key, label, icon: Icon }) => (
          <Link
            key={key}
            href={`/admin/contato?aba=${key}`}
            aria-current={tab === key ? "page" : undefined}
            className={cn(
              "focus-visible:ring-ring/40 flex min-h-11 items-center justify-center gap-1.5 rounded-xl text-sm font-semibold transition-colors outline-none focus-visible:ring-[3px]",
              tab === key ? "bg-card text-foreground shadow-card" : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Icon className="size-4" aria-hidden />
            <span>{label}</span>
            {counts[key] > 0 ? (
              <span className="bg-primary text-primary-foreground rounded-full px-1.5 text-[11px] leading-5 font-semibold tabular-nums">
                {counts[key]}
              </span>
            ) : null}
          </Link>
        ))}
      </nav>

      {tab === "mensagens" ? <Questions showAll={showAll} /> : null}
      {tab === "ouvidoria" ? <Feedback showAll={showAll} semesterId={semester?.id ?? null} /> : null}
      {tab === "anuncios" ? <Flagged /> : null}
    </div>
  );
}

function ToggleAll({ tab, showAll }: { tab: Tab; showAll: boolean }) {
  return (
    <Link
      href={`/admin/contato?aba=${tab}${showAll ? "" : "&todas=1"}`}
      className="text-primary self-end text-sm font-semibold underline-offset-4 hover:underline"
    >
      {showAll ? "Mostrar só as pendentes" : "Ver todas, inclusive respondidas"}
    </Link>
  );
}

async function Questions({ showAll }: { showAll: boolean }) {
  const supabase = await createClient();
  let query = supabase
    .from("delegate_questions")
    .select(
      "id, topic, question, status, answer, source, created_at, student:profiles!delegate_questions_student_id_fkey(full_name, display_name)",
    )
    .order("created_at", { ascending: !showAll })
    .limit(100);
  if (!showAll) query = query.eq("status", "open");
  const { data } = await query;

  return (
    <section className="flex flex-col gap-3">
      <ToggleAll tab="mensagens" showAll={showAll} />
      {data && data.length > 0 ? (
        <ul className="flex flex-col gap-3">
          {data.map((q) => (
            <li key={q.id} className="squircle bg-card flex flex-col gap-3 rounded-2xl border p-4">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                <span className="text-foreground text-sm font-bold">
                  {q.student?.display_name || q.student?.full_name || "Aluno (WhatsApp)"}
                </span>
                <span className="text-muted-foreground">
                  {QUESTION_TOPIC_LABEL[q.topic] ?? "Geral"} · {q.source === "whatsapp" ? "WhatsApp" : "Portal"} ·{" "}
                  <time dateTime={q.created_at}>{formatDateTime(q.created_at)}</time>
                </span>
                {q.status !== "open" ? (
                  <Badge variant={q.status === "answered" ? "success" : "muted"} className="ml-auto">
                    {q.status === "answered" ? "Respondida" : "Arquivada"}
                  </Badge>
                ) : null}
              </div>
              <p className="text-sm whitespace-pre-line text-pretty">{q.question}</p>
              {q.answer ? (
                <p className="bg-primary/6 rounded-xl px-3.5 py-2.5 text-sm whitespace-pre-line">{q.answer}</p>
              ) : null}
              {q.status !== "closed" ? <AnswerForm id={q.id} initialAnswer={q.answer} /> : null}
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState icon={<Inbox aria-hidden />} title="Caixa em dia" description="Nenhuma mensagem esperando resposta." />
      )}
    </section>
  );
}

async function Feedback({ showAll, semesterId }: { showAll: boolean; semesterId: string | null }) {
  const supabase = await createClient();
  let query = supabase
    .from("feedback_tickets")
    .select("id, category, body, status, staff_notes, demand_id, created_at")
    .order("created_at", { ascending: false })
    .limit(100);
  if (!showAll) query = query.in("status", ["new", "triaged"]);
  if (semesterId) query = query.eq("semester_id", semesterId);
  const { data } = await query;

  return (
    <section className="flex flex-col gap-3">
      <p className="text-muted-foreground bg-muted rounded-xl px-3.5 py-3 text-sm text-pretty">
        A ouvidoria não guarda quem enviou e registra só a data, sem a hora exata. Não tente descobrir o autor: a confiança da
        turma depende disso.
      </p>
      <ToggleAll tab="ouvidoria" showAll={showAll} />
      {data && data.length > 0 ? (
        <ul className="flex flex-col gap-3">
          {data.map((f) => (
            <li key={f.id} className="squircle bg-card flex flex-col gap-3 rounded-2xl border p-4">
              <div className="flex items-center gap-2 text-xs">
                <span className="text-foreground text-sm font-bold">{FEEDBACK_CATEGORY_LABEL[f.category] ?? "Geral"}</span>
                <time dateTime={f.created_at} className="text-muted-foreground">
                  {formatDate(f.created_at)}
                </time>
                <Badge variant={f.status === "new" ? "warning" : f.status === "dismissed" ? "muted" : "secondary"} className="ml-auto">
                  {FEEDBACK_STATUS_LABEL[f.status] ?? f.status}
                </Badge>
              </div>
              <p className="text-sm whitespace-pre-line text-pretty">{f.body}</p>
              <FeedbackForm id={f.id} status={f.status} notes={f.staff_notes} converted={Boolean(f.demand_id)} />
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState icon={<ShieldCheck aria-hidden />} title="Nada na ouvidoria" description="Quando alguém mandar algo anônimo, aparece aqui." />
      )}
    </section>
  );
}

async function Flagged() {
  const supabase = await createClient();
  const { data: posts } = await supabase
    .from("posts")
    .select(
      "id, kind, body, status, hidden_reason, report_count, created_at, author:profiles!posts_author_id_fkey(full_name), reports:post_reports(reason, created_at)",
    )
    .or("status.eq.hidden,report_count.gt.0")
    .order("updated_at", { ascending: false })
    .limit(50);
  const { data } = await supabase
    .from("classifieds")
    .select(
      "id, category, title, body, status, hidden_reason, report_count, created_at, author:profiles!classifieds_author_id_fkey(full_name), reports:classified_reports(reason, created_at)",
    )
    .or("status.eq.hidden,report_count.gt.0")
    .order("updated_at", { ascending: false })
    .limit(50);

  const empty = !(data && data.length) && !(posts && posts.length);

  return (
    <section className="flex flex-col gap-3">
      {posts && posts.length > 0 ? (
        <>
          <h2 className="text-lg font-bold tracking-[-0.02em]">Mural</h2>
          <ul className="flex flex-col gap-3">
            {posts.map((p) => (
              <li key={p.id} className="squircle bg-card flex flex-col gap-2 rounded-2xl border p-4">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="text-muted-foreground font-semibold">{p.kind === "kudos" ? "Elogio" : "Post"}</span>
                  <span className="text-muted-foreground">· {p.author?.full_name}</span>
                  <Badge variant={p.status === "hidden" ? "danger" : "warning"} className="ml-auto">
                    {p.status === "hidden" ? "Oculto" : `${p.report_count} denúncia${p.report_count === 1 ? "" : "s"}`}
                  </Badge>
                </div>
                <p className="line-clamp-4 text-sm whitespace-pre-line">{p.body}</p>
                {p.hidden_reason ? <p className="text-destructive text-xs font-medium">{p.hidden_reason}</p> : null}
                {p.reports && p.reports.length > 0 ? (
                  <ul className="bg-muted flex flex-col gap-1 rounded-xl px-3.5 py-2.5 text-sm">
                    {p.reports.map((r, i) => (
                      <li key={i}>“{r.reason}”</li>
                    ))}
                  </ul>
                ) : null}
                <div className="self-start">
                  <ModerationActions id={p.id} hidden={p.status === "hidden"} target="post" />
                </div>
              </li>
            ))}
          </ul>
        </>
      ) : null}
      {data && data.length > 0 ? (
        <h2 className="text-lg font-bold tracking-[-0.02em]">Classificados</h2>
      ) : null}
      {data && data.length > 0 ? (
        <ul className="flex flex-col gap-3">
          {data.map((c) => (
            <li key={c.id} className="squircle bg-card flex flex-col gap-2 rounded-2xl border p-4">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="text-muted-foreground font-semibold">{CLASSIFIED_CATEGORY_LABEL[c.category]}</span>
                <span className="text-muted-foreground">· {c.author?.full_name}</span>
                <Badge variant={c.status === "hidden" ? "danger" : "warning"} className="ml-auto">
                  {c.status === "hidden" ? "Oculto" : `${c.report_count} denúncia${c.report_count === 1 ? "" : "s"}`}
                </Badge>
              </div>
              <p className="font-bold">{c.title}</p>
              {c.body ? <p className="text-muted-foreground line-clamp-3 text-sm">{c.body}</p> : null}
              {c.hidden_reason ? <p className="text-destructive text-xs font-medium">{c.hidden_reason}</p> : null}
              {c.reports && c.reports.length > 0 ? (
                <ul className="bg-muted flex flex-col gap-1 rounded-xl px-3.5 py-2.5 text-sm">
                  {c.reports.map((r, i) => (
                    <li key={i}>“{r.reason}”</li>
                  ))}
                </ul>
              ) : null}
              <div className="self-start">
                <ModerationActions id={c.id} hidden={c.status === "hidden"} />
              </div>
            </li>
          ))}
        </ul>
      ) : null}
      {empty ? (
        <EmptyState icon={<Flag aria-hidden />} title="Nenhuma denúncia" description="Mural e classificados estão tranquilos." />
      ) : null}
    </section>
  );
}
