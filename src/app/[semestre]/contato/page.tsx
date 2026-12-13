import type { Metadata } from "next";
import { Building2, MessageCircle, MessagesSquare } from "lucide-react";
import Link from "next/link";

import { PageHeader } from "@/components/brand/page-header";
import { PageTransition } from "@/components/brand/page-transition";
import { SectionHeading } from "@/components/brand/section-heading";
import { ContactForms } from "@/components/contact/contact-forms";
import { LinkRow } from "@/components/links/link-row";
import { CATEGORY_TONE } from "@/components/links/category-icon";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { List, ListItem } from "@/components/ui/list";
import { getCurrentProfile } from "@/lib/auth/guards";
import { QUESTION_TOPIC_LABEL } from "@/lib/contact";
import { formatDate } from "@/lib/dates";
import { whatsappLink } from "@/lib/phone";
import { getSemesterByCode } from "@/lib/semesters";
import { signedAvatarUrls } from "@/lib/storage";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Contato" };

const ROLE_LABEL: Record<string, string> = { admin: "Delegado", delegate: "Representação" };

export default async function ContatoPage({ params, searchParams }: PageProps<"/[semestre]/contato">) {
  const { semestre } = await params;
  const sp = await searchParams;
  const semester = (await getSemesterByCode(semestre))!;
  const profile = (await getCurrentProfile())!;
  const supabase = await createClient();

  const [{ data: staff }, { data: directory }, { data: questions }, { data: links }] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name, display_name, avatar_path, role")
      .in("role", ["admin", "delegate"])
      .eq("status", "approved")
      .order("role")
      .order("full_name"),
    supabase.rpc("get_directory", { p_semester_id: semester.id }),
    supabase
      .from("delegate_questions")
      .select("id, topic, question, status, answer, answered_at, created_at")
      .eq("student_id", profile.id)
      .order("created_at", { ascending: false })
      .limit(20),
    supabase
      .from("quick_links")
      .select("id, category, title, url, body_md, sort_order")
      .eq("category", "secretaria")
      .or(`semester_id.is.null,semester_id.eq.${semester.id}`)
      .order("sort_order"),
  ]);

  const phones = new Map((directory ?? []).map((d) => [d.student_id, d.phone_e164]));
  const avatars = await signedAvatarUrls((staff ?? []).map((s) => s.avatar_path));

  return (
    <PageTransition>
      <div className="flex flex-col gap-8">
        <PageHeader title="Contato" description="Fale com a representação da turma, com seu nome ou de forma anônima." />

        {staff && staff.length > 0 ? (
          <section className="flex flex-col gap-3" aria-labelledby="rep">
            <h2 id="rep" className="sr-only">
              Representação
            </h2>
            <List>
              {staff.map((s) => {
                const phone = s.id === profile.id ? null : phones.get(s.id);
                const name = s.display_name || s.full_name;
                return (
                  <ListItem
                    key={s.id}
                    leading={<Avatar name={name} src={s.avatar_path ? avatars[s.avatar_path] : null} size="md" decorative />}
                    title={name}
                    subtitle={ROLE_LABEL[s.role] ?? "Representação"}
                    trailing={
                      phone ? (
                        <a
                          href={whatsappLink(phone)}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`WhatsApp de ${name}`}
                          className="bg-success/12 text-success focus-visible:ring-ring/40 grid size-11 place-items-center rounded-full outline-none focus-visible:ring-[3px]"
                        >
                          <MessageCircle className="size-5" aria-hidden />
                        </a>
                      ) : undefined
                    }
                  />
                );
              })}
            </List>
          </section>
        ) : null}

        <section className="surface squircle flex flex-col gap-4 rounded-3xl p-5" aria-labelledby="falar">
          <h2 id="falar" className="text-xl font-bold tracking-[-0.02em]">
            Mandar mensagem
          </h2>
          <ContactForms initialMode={sp.modo === "anonimo" ? "feedback" : "question"} />
        </section>

        {questions && questions.length > 0 ? (
          <section className="flex flex-col gap-3">
            <SectionHeading title="Suas mensagens" icon={<MessagesSquare aria-hidden />} />
            <ul className="flex flex-col gap-3">
              {questions.map((q) => (
                <li key={q.id} className="squircle bg-card flex flex-col gap-2 rounded-2xl border p-4">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-muted-foreground font-semibold">{QUESTION_TOPIC_LABEL[q.topic] ?? "Geral"}</span>
                    <time dateTime={q.created_at} className="text-muted-foreground">
                      · {formatDate(q.created_at)}
                    </time>
                    <span className="ml-auto">
                      {q.status === "answered" ? (
                        <Badge variant="success">Respondida</Badge>
                      ) : q.status === "closed" ? (
                        <Badge variant="muted">Arquivada</Badge>
                      ) : (
                        <Badge variant="warning">Aguardando</Badge>
                      )}
                    </span>
                  </div>
                  <p className="text-sm whitespace-pre-line text-pretty">{q.question}</p>
                  {q.answer ? (
                    <div className="bg-primary/6 border-primary/15 rounded-xl border px-3.5 py-3">
                      <p className="text-primary text-xs font-bold">Resposta da representação</p>
                      <p className="mt-1 text-sm whitespace-pre-line text-pretty">{q.answer}</p>
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <section className="flex flex-col gap-3">
          <SectionHeading title="Secretaria e contatos úteis" icon={<Building2 aria-hidden />} />
          {links && links.length > 0 ? (
            <List>
              {links.map((l) => (
                <LinkRow key={l.id} link={l} tone={CATEGORY_TONE.secretaria} />
              ))}
            </List>
          ) : (
            <p className="text-muted-foreground px-1 text-sm">
              A representação ainda vai cadastrar os contatos da secretaria e da coordenação.
            </p>
          )}
        </section>

        <p className="text-muted-foreground px-1 text-sm text-pretty">
          É um problema da turma toda? Proponha em{" "}
          <Link href={`/${semestre}/demandas`} className="text-primary font-semibold underline-offset-4 hover:underline">
            Pedidos à coordenação
          </Link>
          . Quer um assunto na próxima reunião? Sugira em{" "}
          <Link href={`/${semestre}/reunioes`} className="text-primary font-semibold underline-offset-4 hover:underline">
            Reuniões
          </Link>
          .
        </p>
      </div>
    </PageTransition>
  );
}
