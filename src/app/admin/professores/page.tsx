import type { Metadata } from "next";
import Link from "next/link";
import { Check, EyeOff, GraduationCap, Mail, Ban, RotateCcw, X } from "lucide-react";

import { CopyButton } from "@/components/admin/copy-button";
import { EmptyState } from "@/components/common/empty-state";
import { SubmitButton } from "@/components/forms/submit-button";
import { Badge } from "@/components/ui/badge";
import { requireStaff } from "@/lib/auth/guards";
import { formatDate } from "@/lib/dates";
import { publicEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { teacherName } from "@/lib/teachers";
import { setAnnouncementStatus } from "@/server/actions/announcements";
import { removeTeacherSubject, setTeacherStatus } from "@/server/actions/teachers";

export const metadata: Metadata = { title: "Professores" };

const STATUS_LABEL = {
  pending: { text: "Esperando você", variant: "warning" },
  approved: { text: "Liberado", variant: "success" },
  rejected: { text: "Recusado", variant: "muted" },
  blocked: { text: "Bloqueado", variant: "danger" },
} as const;

export default async function AdminProfessoresPage() {
  await requireStaff();
  const supabase = await createClient();
  const [{ data: rows }, { data: notes }] = await Promise.all([
    supabase
      .from("profiles")
      .select(
        "id, full_name, display_name, status, created_at, student_private(email), teachers(title, note, created_at, teacher_subjects(subjects(id, name)))",
      )
      .eq("role", "teacher")
      .order("created_at", { ascending: false }),
    supabase
      .from("announcements")
      .select("id, title, published_at, subjects(name), author:profiles!announcements_created_by_fkey(full_name, display_name)")
      .not("subject_id", "is", null)
      .eq("status", "published")
      .order("published_at", { ascending: false })
      .limit(10),
  ]);

  const teachers = (rows ?? []).filter((r) => r.teachers);
  const pending = teachers.filter((t) => t.status === "pending");
  const others = teachers.filter((t) => t.status !== "pending");
  const inviteUrl = `${publicEnv.NEXT_PUBLIC_APP_URL.replace(/\/$/, "")}/para-professores`;

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-extrabold tracking-[-0.03em]">Professores</h1>
        <p className="text-muted-foreground max-w-prose text-sm text-pretty">
          Professores liberados mandam recados e marcam provas e entregas só das matérias deles. Eles não veem nada dos
          alunos (carômetro, mural, contatos). Antes de liberar, confira o e-mail: alguém pode tentar se passar por
          professor.
        </p>
        <div className="surface squircle flex flex-wrap items-center gap-2 rounded-xl px-4 py-3 text-sm">
          <span className="font-semibold">Link para mandar aos professores:</span>
          <code className="bg-muted rounded px-1.5 py-0.5 text-xs break-all">{inviteUrl}</code>
          <CopyButton text={inviteUrl} label="Copiar link" toastTitle="Link copiado" />
        </div>
      </header>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-bold tracking-[-0.02em]">
          Pedidos de acesso {pending.length ? <Badge variant="highlight">{pending.length}</Badge> : null}
        </h2>
        {pending.length === 0 ? (
          <p className="text-muted-foreground text-sm">Nenhum pedido esperando.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {pending.map((t) => (
              <TeacherCard key={t.id} t={t} />
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-bold tracking-[-0.02em]">Todos os professores</h2>
        {others.length === 0 ? (
          <EmptyState
            icon={<GraduationCap aria-hidden />}
            title="Nenhum professor ainda"
            description="Mande o link acima para os professores. Os pedidos aparecem aqui."
          />
        ) : (
          <ul className="flex flex-col gap-3">
            {others.map((t) => (
              <TeacherCard key={t.id} t={t} />
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-bold tracking-[-0.02em]">Últimos recados de professores</h2>
        {notes?.length ? (
          <ul className="surface squircle flex flex-col divide-y rounded-2xl">
            {notes.map((n) => (
              <li key={n.id} className="flex items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <Link href={`/admin/avisos/${n.id}`} className="block truncate font-semibold hover:underline">
                    {n.title}
                  </Link>
                  <p className="text-muted-foreground truncate text-xs">
                    {n.author ? teacherName(n.author) : "Professor"}
                    {n.subjects?.name ? `, ${n.subjects.name}` : ""}
                    {n.published_at ? `, ${formatDate(n.published_at)}` : ""}
                  </p>
                </div>
                <form action={setAnnouncementStatus}>
                  <input type="hidden" name="id" value={n.id} />
                  <input type="hidden" name="action" value="archive" />
                  <SubmitButton variant="ghost" size="sm" className="text-destructive" pendingText="...">
                    <EyeOff aria-hidden />
                    Tirar do ar
                  </SubmitButton>
                </form>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted-foreground text-sm">Nenhum recado publicado por professores.</p>
        )}
      </section>
    </div>
  );
}

type Row = {
  id: string;
  full_name: string;
  display_name: string | null;
  status: keyof typeof STATUS_LABEL;
  created_at: string;
  student_private: { email: string | null } | null;
  teachers: {
    title: string;
    note: string | null;
    teacher_subjects: { subjects: { id: string; name: string } | null }[];
  } | null;
};

function TeacherCard({ t }: { t: Row }) {
  const status = STATUS_LABEL[t.status];
  const subjects = (t.teachers?.teacher_subjects ?? []).map((s) => s.subjects).filter((s) => s !== null);
  const email = t.student_private?.email;

  return (
    <li className="surface squircle flex flex-col gap-3 rounded-2xl p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-bold">{teacherName({ ...t, title: t.teachers?.title })}</p>
          <p className="text-muted-foreground text-xs">
            {t.full_name}, pediu em {formatDate(t.created_at)}
          </p>
        </div>
        <Badge variant={status.variant}>{status.text}</Badge>
      </div>

      {email ? (
        <p className="flex items-center gap-1.5 text-sm">
          <Mail className="text-muted-foreground size-4" aria-hidden />
          <span className="break-all">{email}</span>
        </p>
      ) : null}
      {t.teachers?.note ? (
        <p className="bg-muted/60 rounded-xl px-3 py-2 text-sm text-pretty">&ldquo;{t.teachers.note}&rdquo;</p>
      ) : null}

      <div className="flex flex-wrap gap-1.5">
        {subjects.length === 0 ? <span className="text-muted-foreground text-sm">Nenhuma matéria marcada</span> : null}
        {subjects.map((s) => (
          <form key={s.id} action={removeTeacherSubject}>
            <input type="hidden" name="teacher_id" value={t.id} />
            <input type="hidden" name="subject_id" value={s.id} />
            <button
              type="submit"
              className="bg-secondary text-secondary-foreground hover:bg-destructive/12 hover:text-destructive focus-visible:ring-ring/40 inline-flex min-h-9 items-center gap-1 rounded-full px-3 text-xs font-semibold transition-colors outline-none focus-visible:ring-[3px]"
              aria-label={`Tirar ${s.name} deste professor`}
              title="Tirar esta matéria do professor"
            >
              {s.name}
              <X className="size-3" aria-hidden />
            </button>
          </form>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        {t.status === "pending" ? (
          <>
            <StatusButton id={t.id} action="approve" variant="default">
              <Check aria-hidden /> Liberar acesso
            </StatusButton>
            <StatusButton id={t.id} action="reject" variant="ghost">
              <X aria-hidden /> Recusar
            </StatusButton>
          </>
        ) : t.status === "approved" ? (
          <StatusButton id={t.id} action="block" variant="ghost" className="text-destructive">
            <Ban aria-hidden /> Bloquear
          </StatusButton>
        ) : (
          <StatusButton id={t.id} action="restore" variant="outline">
            <RotateCcw aria-hidden /> Liberar acesso
          </StatusButton>
        )}
      </div>
    </li>
  );
}

function StatusButton({
  id,
  action,
  variant,
  className,
  children,
}: {
  id: string;
  action: "approve" | "reject" | "block" | "restore";
  variant: "default" | "ghost" | "outline";
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <form action={setTeacherStatus}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="action" value={action} />
      <SubmitButton variant={variant} size="sm" className={className} pendingText="Salvando...">
        {children}
      </SubmitButton>
    </form>
  );
}
