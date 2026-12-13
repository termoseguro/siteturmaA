import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, GraduationCap, Pencil, Users } from "lucide-react";

import { AnnouncementBody } from "@/components/announcements/announcement-body";
import { AnnouncementBadges, AnnouncementIcon, audienceLabel } from "@/components/announcements/announcement-meta";
import { PageTransition } from "@/components/brand/page-transition";
import { Button } from "@/components/ui/button";
import { isStaff, requireStudent } from "@/lib/auth/guards";
import { formatDateTime } from "@/lib/dates";
import { getSemesterByCode } from "@/lib/semesters";
import { createClient } from "@/lib/supabase/server";
import { teacherName } from "@/lib/teachers";

const SELECT =
  "id, title, body_md, is_urgent, is_official, pinned, audience, published_at, updated_at, announcement_groups(practical_groups(name)), subjects(name), author:profiles!announcements_created_by_fkey(full_name, display_name, teachers(title))" as const;

async function load(semesterId: string, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("announcements")
    .select(SELECT)
    .eq("id", id)
    .eq("semester_id", semesterId)
    .eq("status", "published")
    .maybeSingle();
  return data;
}

export async function generateMetadata({ params }: PageProps<"/[semestre]/avisos/[id]">): Promise<Metadata> {
  const { semestre, id } = await params;
  const semester = await getSemesterByCode(semestre);
  const a = semester ? await load(semester.id, id) : null;
  return { title: a?.title ?? "Aviso" };
}

export default async function AvisoPage({ params }: PageProps<"/[semestre]/avisos/[id]">) {
  const { semestre, id } = await params;
  const semester = (await getSemesterByCode(semestre))!;
  const profile = await requireStudent();
  const a = await load(semester.id, id);
  if (!a) notFound();

  const groups = a.announcement_groups.map((g) => g.practical_groups?.name).filter(Boolean) as string[];
  // Editado depois de publicado (mais de 1 minuto de diferença)?
  const edited =
    a.published_at && new Date(a.updated_at).getTime() - new Date(a.published_at).getTime() > 60_000;

  return (
    <PageTransition>
      <article className="flex flex-col gap-6">
        <div className="-mt-1 flex items-center justify-between">
          <Link
            href={`/${semester.code}/avisos`}
            className="text-primary hover:bg-primary/8 -ml-3 inline-flex min-h-11 items-center gap-0.5 rounded-full pr-3 pl-2 text-sm font-semibold transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40"
          >
            <ChevronLeft className="size-5" aria-hidden />
            Avisos
          </Link>
          {isStaff(profile) ? (
            <Button asChild variant="ghost" size="sm">
              <Link href={`/admin/avisos/${a.id}`}>
                <Pencil aria-hidden />
                Editar
              </Link>
            </Button>
          ) : null}
        </div>

        <header className="flex flex-col gap-4">
          <div className="flex items-center gap-3">
            <AnnouncementIcon a={a} size="lg" />
            <AnnouncementBadges a={a} showPinned />
          </div>
          <h1 className="text-[1.85rem] leading-[1.12] font-extrabold tracking-[-0.03em] text-balance [overflow-wrap:anywhere]">
            {a.title}
          </h1>
          {a.subjects && a.author?.teachers ? (
            <p className="text-primary inline-flex items-center gap-1.5 text-sm font-semibold">
              <GraduationCap className="size-4" aria-hidden />
              Recado de {teacherName({ ...a.author, title: a.author.teachers.title })}, {a.subjects.name}
            </p>
          ) : null}
          <div className="text-muted-foreground flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
            {a.published_at ? (
              <time data-numeric dateTime={a.published_at} className="first-letter:uppercase">
                {formatDateTime(a.published_at)}
              </time>
            ) : null}
            <span className="inline-flex items-center gap-1.5">
              <Users className="size-4" aria-hidden />
              {audienceLabel(a.audience, groups)}
            </span>
            {edited ? <span>Editado</span> : null}
          </div>
        </header>

        <div className="surface squircle rounded-2xl px-5 py-5">
          <AnnouncementBody text={a.body_md} />
        </div>
      </article>
    </PageTransition>
  );
}
