import "server-only";

import { signedAvatarUrls, signedPostUrls } from "@/lib/storage";
import { createClient } from "@/lib/supabase/server";

export const FEED_PAGE = 20;

const SELECT =
  "id, author_id, kind, kudos_to, body, photo_path, status, like_count, comment_count, created_at, author:profiles!posts_author_id_fkey(full_name, display_name, avatar_path), kudos:profiles!posts_kudos_to_fkey(full_name, display_name)";

export type FeedPost = {
  id: string;
  authorId: string;
  authorName: string;
  authorAvatar: string | null;
  kind: "post" | "kudos";
  kudosName: string | null;
  body: string;
  photoUrl: string | null;
  hidden: boolean;
  likeCount: number;
  commentCount: number;
  likedByMe: boolean;
  createdAt: string;
};

const nameOf = (p: { full_name: string; display_name: string | null } | null) =>
  p?.display_name?.trim() || p?.full_name?.trim() || "Colega";

/** Posts do mural já com nomes, fotos assinadas e se eu curti. */
export async function loadPosts(
  me: string,
  opts: { before?: string | null; id?: string; authorOrKudos?: string } = {},
): Promise<FeedPost[]> {
  const supabase = await createClient();
  let query = supabase.from("posts").select(SELECT).order("created_at", { ascending: false }).limit(FEED_PAGE);
  if (opts.id) query = query.eq("id", opts.id);
  else query = query.eq("status", "visible");
  if (opts.before) query = query.lt("created_at", opts.before);
  if (opts.authorOrKudos) query = query.or(`author_id.eq.${opts.authorOrKudos},kudos_to.eq.${opts.authorOrKudos}`);
  const { data } = await query;
  const rows = data ?? [];
  if (!rows.length) return [];

  const [{ data: likes }, avatars, photos] = await Promise.all([
    supabase
      .from("post_likes")
      .select("post_id")
      .eq("student_id", me)
      .in(
        "post_id",
        rows.map((r) => r.id),
      ),
    signedAvatarUrls(rows.map((r) => r.author?.avatar_path)),
    signedPostUrls(rows.map((r) => r.photo_path)),
  ]);
  const liked = new Set((likes ?? []).map((l) => l.post_id));

  return rows.map((r) => ({
    id: r.id,
    authorId: r.author_id,
    authorName: nameOf(r.author),
    authorAvatar: r.author?.avatar_path ? (avatars[r.author.avatar_path] ?? null) : null,
    kind: r.kind,
    kudosName: r.kudos ? nameOf(r.kudos) : null,
    body: r.body,
    photoUrl: r.photo_path ? (photos[r.photo_path] ?? null) : null,
    hidden: r.status === "hidden",
    likeCount: r.like_count,
    commentCount: r.comment_count,
    likedByMe: liked.has(r.id),
    createdAt: r.created_at,
  }));
}
