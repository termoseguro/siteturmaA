import type { Metadata } from "next";
import Link from "next/link";
import { Megaphone } from "lucide-react";

import { AnnouncementBadges, AnnouncementIcon } from "@/components/announcements/announcement-meta";
import { PageHeader } from "@/components/brand/page-header";
import { PageTransition } from "@/components/brand/page-transition";
import { SectionHeading } from "@/components/brand/section-heading";
import { EmptyState } from "@/components/common/empty-state";
import { List, ListItem } from "@/components/ui/list";
import { isStaff, requireStudent } from "@/lib/auth/guards";
import { formatDate } from "@/lib/dates";
import { getSemesterByCode } from "@/lib/semesters";
import { createClient } from "@/lib/supabase/server";
import { teacherName } from "@/lib/teachers";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Avisos" };

type Row = {
  id: string;
  title: string;
  is_urgent: boolean;
  is_official: boolean;
  pinned: boolean;
  audience: string;
  published_at: string | null;
  announcement_groups: { practical_group_id: string; practical_groups: { name: string } | null }[];
  /** Recado de professor: matéria e autor. */
  subjects: { name: string } | null;
  author: { full_name: string; display_name: string | null; teachers: { title: string } | null } | null;
};

export default async function AvisosPage({ params, searchParams }: PageProps<"/[semestre]/avisos">) {
  const [{ semestre }, query] = await Promise.all([params, searchParams]);
  const semester = (await getSemesterByCode(semestre))!;
  const profile = await requireStudent();
  const supabase = await createClient();

  const [{ data }, { data: membership }] = await Promise.all([
    supabase
      .from("announcements")
      .select(
        "id, title, is_urgent, is_official, pinned, audience, published_at, announcement_groups(practical_group_id, practical_groups(name)), subjects(name), author:profiles!announcements_created_by_fkey(full_name, display_name, teachers(title))",
      )
      .eq("semester_id", semester.id)
      .eq("status", "published")
      .order("pinned", { ascending: false })
      .order("published_at", { ascending: false })
      .limit(200),
    supabase
      .from("semester_members")
      .select("practical_group_id")
      .eq("semester_id", semester.id)
      .eq("student_id", profile.id)
      .maybeSingle(),
  ]);

  const all = (data ?? []) as Row[];
  const myGroup = membership?.practical_group_id ?? null;
  // Segmentação é para reduzir ruído, não sigilo: por padrão mostra o que é da
  // turma toda e do meu grupo; "Todos" mostra também os dos outros grupos.
  const isForMe = (a: Row) =>
    a.audience !== "groups" || (myGroup !== null && a.announcement_groups.some((g) => g.practical_group_id === myGroup));
  const hiddenCount = all.filter((a) => !isForMe(a)).length;
  const showAll = query.todos === "1" || isStaff(profile) || myGroup === null;
  const visible = showAll ? all : all.filter(isForMe);
  const pinned = visible.filter((a) => a.pinned);
  const recent = visible.filter((a) => !a.pinned);
  const base = `/${semester.code}/avisos`;

  const renderList = (rows: Row[]) => (
    <List>
      {rows.map((a) => {
        const groups = a.announcement_groups.map((g) => g.practical_groups?.name).filter(Boolean) as string[];
        return (
          <ListItem
            key={a.id}
            href={`${base}/${a.id}`}
            leading={<AnnouncementIcon a={a} />}
            title={a.title}
            subtitle={
              <>
                {a.published_at ? (
                  <time data-numeric dateTime={a.published_at}>
                    {formatDate(a.published_at)}
                  </time>
                ) : null}
                {a.audience === "groups" && groups.length ? <span>, para {groups.join(", ")}</span> : null}
                {a.subjects && a.author?.teachers ? (
                  <span>
                    , {teacherName({ ...a.author, title: a.author.teachers.title })} ({a.subjects.name})
                  </span>
                ) : null}
              </>
            }
            trailing={<AnnouncementBadges a={a} />}
          />
        );
      })}
    </List>
  );

  return (
    <PageTransition>
      <div className="flex flex-col gap-6">
        <PageHeader title="Avisos" description="Recados da representação e dos professores, num lugar só." />

        {!isStaff(profile) && myGroup && hiddenCount > 0 ? (
          <nav aria-label="Quais avisos mostrar" className="flex gap-2">
            {[
              { href: base, label: "Para mim", active: !showAll },
              { href: `${base}?todos=1`, label: "Todos os grupos práticos", active: showAll },
            ].map((t) => (
              <Link
                key={t.href}
                href={t.href}
                replace
                aria-current={t.active ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-semibold transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40",
                  t.active
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-card text-foreground/80 hover:bg-accent",
                )}
              >
                {t.label}
              </Link>
            ))}
          </nav>
        ) : null}

        {visible.length === 0 ? (
          <EmptyState
            icon={<Megaphone aria-hidden />}
            title="Nenhum aviso por enquanto"
            description="Quando o delegado publicar um recado, ele aparece aqui e no grupo da turma."
          />
        ) : (
          <>
            {pinned.length ? (
              <section className="flex flex-col gap-3">
                <SectionHeading title="Fixados" />
                {renderList(pinned)}
              </section>
            ) : null}
            {recent.length ? (
              <section className="flex flex-col gap-3">
                {pinned.length ? <SectionHeading title="Recentes" /> : null}
                {renderList(recent)}
              </section>
            ) : null}
          </>
        )}
      </div>
    </PageTransition>
  );
}
