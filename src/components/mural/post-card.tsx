import Link from "next/link";
import { MessageCircle, PartyPopper } from "lucide-react";

import { LikeButton } from "@/components/mural/like-button";
import { PostMenu } from "@/components/mural/post-menu";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { timeAgo } from "@/lib/dates";
import type { FeedPost } from "@/lib/mural";
import { cn } from "@/lib/utils";

/** Um post do mural (ou um elogio). Em `detail`, o texto não é cortado e não há link para si mesmo. */
export function PostCard({
  post,
  href,
  meId,
  detail = false,
  afterDeleteHref,
}: {
  post: FeedPost;
  href: string;
  meId: string;
  detail?: boolean;
  afterDeleteHref?: string;
}) {
  const own = post.authorId === meId;
  const kudos = post.kind === "kudos";

  return (
    <article
      className={cn(
        "squircle bg-card shadow-card grid grid-cols-[auto_1fr_auto] gap-x-3 rounded-3xl border p-4",
        kudos && "border-primary/25 bg-[color-mix(in_oklch,var(--primary)_6%,var(--card))]",
      )}
      aria-labelledby={`post-${post.id}-author`}
    >
      <Avatar name={post.authorName} src={post.authorAvatar} size="md" decorative />
      <div className="min-w-0 self-center">
        <p id={`post-${post.id}-author`} className="truncate leading-tight font-bold">
          {own ? "Você" : post.authorName}
          {kudos && post.kudosName ? (
            <span className="text-muted-foreground font-medium">
              {" "}
              elogiou <span className="text-foreground font-bold">{post.kudosName}</span>
            </span>
          ) : null}
        </p>
        <p className="text-muted-foreground text-xs">
          <time dateTime={post.createdAt}>{timeAgo(post.createdAt)}</time>
          {post.hidden ? (
            <Badge variant="danger" className="ml-2">
              Oculto
            </Badge>
          ) : null}
        </p>
      </div>
      <PostMenu postId={post.id} own={own} afterDeleteHref={afterDeleteHref} />

      <div className="col-span-3 mt-3 flex flex-col gap-3">
        {kudos ? (
          <p className="text-primary flex items-center gap-1.5 text-xs font-bold">
            <PartyPopper className="size-4" aria-hidden /> Elogio
          </p>
        ) : null}
        <p className={cn("text-[0.975rem] leading-relaxed whitespace-pre-line text-pretty [overflow-wrap:anywhere]", !detail && "line-clamp-[12]")}>
          {post.body}
        </p>
        {post.photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- URL temporária do Storage privado
          <img
            src={post.photoUrl}
            alt=""
            loading="lazy"
            className="squircle bg-muted -mx-1 max-h-[32rem] min-h-48 w-[calc(100%+0.5rem)] rounded-2xl border object-cover"
          />
        ) : null}
      </div>

      <div className="col-span-3 -mb-2 -ml-3 mt-1 flex items-center">
        <LikeButton postId={post.id} liked={post.likedByMe} count={post.likeCount} />
        {detail ? (
          <span className="text-muted-foreground inline-flex min-h-11 items-center gap-1.5 px-3 text-sm font-semibold">
            <MessageCircle className="size-5" aria-hidden />
            <span data-numeric>{post.commentCount || ""}</span>
          </span>
        ) : (
          <Link
            href={href}
            className="text-muted-foreground hover:text-foreground focus-visible:ring-ring/40 inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-semibold outline-none focus-visible:ring-[3px]"
            aria-label={post.commentCount ? `${post.commentCount} comentários` : "Comentar"}
          >
            <MessageCircle className="size-5" aria-hidden />
            <span data-numeric>{post.commentCount ? post.commentCount : "Comentar"}</span>
          </Link>
        )}
      </div>
    </article>
  );
}
