import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarPlus, CircleCheck, Clock3, Megaphone, Pencil, UserX } from "lucide-react";

import { EmptyState } from "@/components/common/empty-state";
import { TeacherSignupForm } from "@/components/teachers/teacher-signup-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { List, ListItem } from "@/components/ui/list";
import { getCurrentProfile, isTeacher } from "@/lib/auth/guards";
import { EVENT_KIND_LABEL, EVENT_KIND_TONE } from "@/lib/calendar/kinds";
import { formatDate, formatDateTime } from "@/lib/dates";
import { getActiveSemester } from "@/lib/semesters";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { teacherName } from "@/lib/teachers";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Área do professor" };

const DONE: Record<string, string> = {
  recado: "Recado publicado. A turma já vê no portal e ele vai para o grupo do WhatsApp.",
  removido: "Recado retirado do portal.",
  data: "Data salva. Ela já aparece no calendário da turma.",
  cancelada: "Data cancelada. A turma vê que foi cancelada.",
};

export default async function ProfessorPage({ searchParams }: PageProps<"/professor">) {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login?next=/professor");

  // Conta nova, sem cadastro nenhum: mostra o cadastro de professor.
  if (profile.role === "student" && !profile.consent_at && profile.status === "pending") {
    return <Signup defaultName={profile.full_name} />;
  }
  // Aluno (ou equipe) com cadastro: esta área não é para ele.
  if (profile.role !== "teacher") {
    return (
      <Notice
        icon={<UserX aria-hidden />}
        title="Esta conta é de aluno"
        text="A área do professor é só para docentes. Se você é professor e usou esta conta por engano, saia e entre com outro e-mail."
      >
        <Button asChild variant="outline">
          <Link href="/">Ir para o portal da turma</Link>
        </Button>
      </Notice>
    );
  }
  if (profile.status === "rejected" || profile.status === "blocked") {
    return (
      <Notice
        icon={<UserX aria-hidden />}
        title="Acesso não liberado"
        text="A representação da turma não liberou este cadastro. Se achar que foi engano, fale com o delegado da turma."
      />
    );
  }
  if (!isTeacher(profile)) {
    return (
      <Notice
        icon={<Clock3 aria-hidden />}
        title="Cadastro enviado! Agora é com a representação"
        text="O delegado da turma vai conferir se é você mesmo e liberar o acesso. Costuma ser rápido. Quando for liberado, é só voltar nesta página."
      >
        <Button asChild variant="outline">
          <Link href="/professor" prefetch={false}>
            Já fui liberado? Conferir de novo
          </Link>
        </Button>
      </Notice>
    );
  }

  return <Dashboard profileId={profile.id} fullName={profile.full_name} displayName={profile.display_name} searchParams={await searchParams} />;
}

async function Signup({ defaultName }: { defaultName: string }) {
  const semester = await getActiveSemester();
  // Nome das matérias não é dado sensível; a conta nova ainda não lê a tabela pela RLS.
  const { data: subjects } = semester
    ? await createServiceClient().from("subjects").select("id, name").eq("semester_id", semester.id).order("name")
    : { data: [] };

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-[2rem] leading-[1.1] font-extrabold tracking-[-0.03em] text-balance">
          Boas-vindas! Vamos criar seu acesso de professor
        </h1>
        <p className="text-muted-foreground text-[0.95rem] text-pretty">
          Leva um minuto. Depois a representação da turma confere e libera. Com o acesso, você manda recados e marca
          provas e entregas, e a turma recebe no portal e no grupo do WhatsApp.
        </p>
      </header>
      <TeacherSignupForm defaultName={defaultName} subjects={subjects ?? []} />
    </div>
  );
}

async function Dashboard({
  profileId,
  fullName,
  displayName,
  searchParams,
}: {
  profileId: string;
  fullName: string;
  displayName: string | null;
  searchParams: Record<string, string | string[] | undefined>;
}) {
  const supabase = await createClient();
  const since = yesterdayIso();
  const [{ data: teacher }, { data: mySubjects }, { data: notes }, { data: events }] = await Promise.all([
    supabase.from("teachers").select("title").eq("id", profileId).maybeSingle(),
    supabase.from("teacher_subjects").select("subjects(id, name, semester_id)").eq("teacher_id", profileId),
    supabase
      .from("announcements")
      .select("id, title, is_urgent, published_at, subjects(name)")
      .eq("created_by", profileId)
      .eq("status", "published")
      .order("published_at", { ascending: false })
      .limit(15),
    supabase
      .from("calendar_events")
      .select("id, title, kind, starts_at, all_day, subjects(name)")
      .eq("created_by", profileId)
      .is("canceled_at", null)
      .gte("starts_at", since)
      .order("starts_at")
      .limit(20),
  ]);

  const semester = await getActiveSemester();
  const subjects = (mySubjects ?? [])
    .map((r) => r.subjects)
    .filter((s): s is NonNullable<typeof s> => Boolean(s) && s!.semester_id === semester?.id);
  const name = teacherName({ title: teacher?.title, display_name: displayName, full_name: fullName });
  const done = typeof searchParams.feito === "string" ? DONE[searchParams.feito] : undefined;
  const noSubjects = subjects.length === 0;

  return (
    <div className="flex flex-col gap-7">
      <header className="flex flex-col gap-1">
        <p className="text-primary text-sm font-semibold">{semester?.label ?? "Sem semestre ativo"}</p>
        <h1 className="text-[2rem] leading-[1.1] font-extrabold tracking-[-0.03em] text-balance">Olá, {name}!</h1>
      </header>

      {done ? (
        <p role="status" className="squircle bg-success/12 text-success flex items-start gap-2 rounded-xl px-3.5 py-3 text-sm font-medium">
          <CircleCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
          {done}
        </p>
      ) : null}

      {noSubjects ? (
        <div className="surface squircle flex flex-col gap-3 rounded-2xl p-5">
          <p className="font-semibold">Primeiro, escolha suas matérias deste semestre</p>
          <p className="text-muted-foreground text-sm text-pretty">
            Os recados e as datas ficam ligados à matéria, para a turma saber de onde vem cada aviso.
          </p>
          <Button asChild variant="brand" className="self-start">
            <Link href="/professor/materias">Escolher matérias</Link>
          </Button>
        </div>
      ) : (
        <section aria-label="O que você quer fazer" className="grid gap-3 sm:grid-cols-2">
          <BigAction
            href="/professor/recado/novo"
            icon={<Megaphone aria-hidden />}
            title="Mandar um recado"
            text="Aviso para a turma toda"
            primary
          />
          <BigAction
            href="/professor/data/nova"
            icon={<CalendarPlus aria-hidden />}
            title="Marcar prova ou entrega"
            text="Entra no calendário da turma"
          />
        </section>
      )}

      {!noSubjects ? (
        <section className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-bold tracking-[-0.02em]">Suas matérias</h2>
            <Button asChild variant="ghost" size="sm">
              <Link href="/professor/materias">
                <Pencil aria-hidden />
                Alterar
              </Link>
            </Button>
          </div>
          <ul className="flex flex-wrap gap-2">
            {subjects.map((s) => (
              <li key={s.id}>
                <Badge variant="secondary" className="px-3 py-1 text-sm">
                  {s.name}
                </Badge>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-bold tracking-[-0.02em]">Próximas datas que você marcou</h2>
        {events?.length ? (
          <List>
            {events.map((e) => (
              <ListItem
                key={e.id}
                href={`/professor/data/${e.id}`}
                title={e.title}
                subtitle={
                  <>
                    <time dateTime={e.starts_at} className="first-letter:uppercase">
                      {formatDateTime(e.starts_at, e.all_day)}
                    </time>
                    {e.subjects?.name ? <span>, {e.subjects.name}</span> : null}
                  </>
                }
                trailing={<Badge variant={EVENT_KIND_TONE[e.kind].badge}>{EVENT_KIND_LABEL[e.kind]}</Badge>}
              />
            ))}
          </List>
        ) : (
          <p className="text-muted-foreground text-sm">Nenhuma data marcada por você.</p>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-bold tracking-[-0.02em]">Seus recados</h2>
        {notes?.length ? (
          <List>
            {notes.map((n) => (
              <ListItem
                key={n.id}
                href={`/professor/recado/${n.id}`}
                title={n.title}
                subtitle={
                  <>
                    {n.published_at ? <time dateTime={n.published_at}>{formatDate(n.published_at)}</time> : null}
                    {n.subjects?.name ? <span>, {n.subjects.name}</span> : null}
                  </>
                }
                trailing={n.is_urgent ? <Badge variant="destructive">Urgente</Badge> : null}
              />
            ))}
          </List>
        ) : (
          <EmptyState
            icon={<Megaphone aria-hidden />}
            title="Nenhum recado ainda"
            description="Quando você mandar um recado, ele aparece aqui. Dá para corrigir ou tirar do ar depois."
          />
        )}
      </section>
    </div>
  );
}

function BigAction({
  href,
  icon,
  title,
  text,
  primary,
}: {
  href: string;
  icon: ReactNode;
  title: string;
  text: string;
  primary?: boolean;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "squircle pressable focus-visible:ring-ring/40 flex min-h-24 items-center gap-4 rounded-2xl p-5 outline-none focus-visible:ring-[3px]",
        primary ? "bg-brand shadow-glow text-white" : "surface",
      )}
    >
      <span
        className={cn(
          "grid size-12 shrink-0 place-items-center rounded-full [&_svg]:size-6",
          primary ? "bg-white/18" : "bg-primary/10 text-primary",
        )}
      >
        {icon}
      </span>
      <span className="flex flex-col gap-0.5">
        <span className="text-[1.05rem] leading-tight font-bold">{title}</span>
        <span className={cn("text-sm", primary ? "text-white/85" : "text-muted-foreground")}>{text}</span>
      </span>
    </Link>
  );
}

function Notice({ icon, title, text, children }: { icon: ReactNode; title: string; text: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-5 pt-8 text-center">
      <span className="bg-primary/10 text-primary grid size-16 place-items-center rounded-full [&_svg]:size-7">{icon}</span>
      <h1 className="text-[1.75rem] leading-[1.15] font-extrabold tracking-[-0.03em] text-balance">{title}</h1>
      <p className="text-muted-foreground max-w-md text-[0.95rem] text-pretty">{text}</p>
      {children}
    </div>
  );
}

/** Datas de ontem para frente (fora do componente: a regra de pureza do React não vale aqui). */
function yesterdayIso() {
  return new Date(Date.now() - 86_400_000).toISOString();
}
