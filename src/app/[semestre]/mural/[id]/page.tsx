import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { z } from "zod";

import { PageTransition } from "@/components/brand/page-transition";
import { CommentForm, CommentList, type CommentItem } from "@/components/mural/comments";
import { PostCard } from "@/components/mural/post-card";
import { getCurrentProfile, isStaff } from "@/lib/auth/guards";
import { timeAgo } from "@/lib/dates";
import { loadPosts } from "@/lib/mural";
import { signedAvatarUrls } from "@/lib/storage";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Post do mural" };

export default async function PostPage({ params }: PageProps<"/[semestre]/mural/[id]">) {
  const { semestre, id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const me = (await getCurrentProfile())!;
  const [post] = await loadPosts(me.id, { id });
  if (!post) notFound();

  const supabase = await createClient();
  const { data: rows } = await supabase
    .from("post_comments")
    .select("id, author_id, body, created_at, author:profiles!post_comments_author_id_fkey(full_name, display_name, avatar_path)")
    .eq("post_id", id)
    .order("created_at")
    .limit(200);
  const avatars = await signedAvatarUrls((rows ?? []).map((r) => r.author?.avatar_path));
  const staff = isStaff(me);
  const comments: CommentItem[] = (rows ?? []).map((r) => ({
    id: r.id,
    authorName: r.author?.display_name || r.author?.full_name || "Colega",
    authorAvatar: r.author?.avatar_path ? (avatars[r.author.avatar_path] ?? null) : null,
    body: r.body,
    when: timeAgo(r.created_at),
    createdAt: r.created_at,
    own: r.author_id === me.id,
    canDelete: r.author_id === me.id || post.authorId === me.id || staff,
  }));
  const base = `/${semestre}/mural`;

  return (
    <PageTransition>
      <div className="flex flex-col gap-5">
        <Link
          href={base}
          className="text-primary focus-visible:ring-ring/40 -ml-1 inline-flex w-fit items-center gap-0.5 rounded-lg text-sm font-semibold outline-none focus-visible:ring-[3px]"
        >
          <ChevronLeft className="size-4" aria-hidden /> Mural
        </Link>
        <PostCard post={post} meId={me.id} href={`${base}/${post.id}`} detail afterDeleteHref={base} />
        <section aria-labelledby="comentarios" className="flex flex-col gap-4">
          <h2 id="comentarios" className="text-lg font-bold tracking-[-0.02em]">
            Comentários
          </h2>
          <CommentList comments={comments} />
          {post.hidden ? null : <CommentForm postId={post.id} />}
        </section>
      </div>
    </PageTransition>
  );
}
