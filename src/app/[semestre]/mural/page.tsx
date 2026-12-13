import type { Metadata } from "next";
import Link from "next/link";
import { Newspaper } from "lucide-react";

import { PageHeader } from "@/components/brand/page-header";
import { PageTransition } from "@/components/brand/page-transition";
import { EmptyState } from "@/components/common/empty-state";
import { getMyAvatarUrl } from "@/components/layout/my-avatar";
import { PostCard } from "@/components/mural/post-card";
import { PostComposer } from "@/components/mural/post-composer";
import { TurmaTabs } from "@/components/mural/turma-tabs";
import { Button } from "@/components/ui/button";
import { getCurrentProfile } from "@/lib/auth/guards";
import { FEED_PAGE, loadPosts } from "@/lib/mural";
import { getSemesterByCode } from "@/lib/semesters";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Mural da turma" };

export default async function MuralPage({ params, searchParams }: PageProps<"/[semestre]/mural">) {
  const { semestre } = await params;
  const sp = await searchParams;
  const before = typeof sp.antes === "string" && !Number.isNaN(Date.parse(sp.antes)) ? sp.antes : null;
  const kudosTo = typeof sp.elogiar === "string" ? sp.elogiar : "";
  const semester = (await getSemesterByCode(semestre))!;
  const me = (await getCurrentProfile())!;
  const supabase = await createClient();
  const base = `/${semestre}`;

  const [posts, { data: members }, myAvatar] = await Promise.all([
    loadPosts(me.id, { before }),
    supabase
      .from("semester_members")
      .select("student:profiles!semester_members_student_id_fkey(id, full_name, display_name, status)")
      .eq("semester_id", semester.id),
    getMyAvatarUrl(me.avatar_path),
  ]);
  const classmates = (members ?? [])
    .map((m) => m.student)
    .filter((s): s is NonNullable<typeof s> => Boolean(s) && s!.status === "approved" && s!.id !== me.id)
    .map((s) => ({ id: s.id, name: s.display_name ? `${s.display_name} (${s.full_name})` : s.full_name }))
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  const last = posts.at(-1);

  return (
    <PageTransition>
      <div className="flex flex-col gap-5">
        <TurmaTabs base={base} active="mural" />
        <PageHeader title="Mural" description="Recados, fotos e elogios da turma. Todo mundo da turma vê." />

        {before ? null : (
          <PostComposer
            meId={me.id}
            meName={me.display_name || me.full_name}
            meAvatar={myAvatar}
            classmates={classmates}
            initialKudosTo={classmates.some((c) => c.id === kudosTo) ? kudosTo : ""}
          />
        )}

        {posts.length > 0 ? (
          <div className="flex flex-col gap-3">
            {posts.map((p) => (
              <PostCard key={p.id} post={p} meId={me.id} href={`${base}/mural/${p.id}`} />
            ))}
          </div>
        ) : (
          <EmptyState
            icon={<Newspaper aria-hidden />}
            title={before ? "Não há posts mais antigos" : "O mural está esperando o primeiro post"}
            description="Foto da aula, um recado, um elogio para quem te ajudou. A turma toda vê."
          />
        )}

        {last && posts.length === FEED_PAGE ? (
          <Button asChild variant="outline" className="self-center">
            <Link href={`${base}/mural?antes=${encodeURIComponent(last.createdAt)}`}>Ver posts mais antigos</Link>
          </Button>
        ) : null}
        {before ? (
          <Button asChild variant="ghost" className="self-center">
            <Link href={`${base}/mural`}>Voltar ao mais recente</Link>
          </Button>
        ) : null}
      </div>
    </PageTransition>
  );
}
