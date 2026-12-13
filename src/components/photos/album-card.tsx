import Link from "next/link";
import { Images } from "lucide-react";

import { albumDateShort, photoCount } from "@/lib/photos";
import { cn } from "@/lib/utils";

export type AlbumSummary = {
  id: string;
  title: string;
  event_date: string;
  location: string | null;
  coverUrl: string | null;
  count: number;
};

/** Capa grande do álbum com o nome e a data embaixo (a foto é a protagonista). */
export function AlbumCard({ album, href, className, variant = "large" }: { album: AlbumSummary; href: string; className?: string; variant?: "large" | "small" }) {
  return (
    <Link
      href={href}
      className={cn(
        "group focus-visible:ring-ring/40 flex flex-col gap-2.5 rounded-3xl outline-none focus-visible:ring-[3px] focus-visible:ring-offset-4 focus-visible:ring-offset-background",
        className,
      )}
    >
      <div
        className={cn(
          "bg-muted squircle shadow-card relative overflow-hidden rounded-3xl",
          variant === "large" ? "aspect-[4/3]" : "aspect-square",
        )}
      >
        {album.coverUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- URL temporária do Storage
          <img
            src={album.coverUrl}
            alt=""
            loading="lazy"
            decoding="async"
            className="size-full object-cover transition-transform duration-500 ease-(--ease-out-soft) group-hover:scale-[1.03] motion-reduce:transition-none"
          />
        ) : (
          <span className="bg-brand-soft text-primary grid size-full place-items-center">
            <Images className="size-8" strokeWidth={1.7} aria-hidden />
          </span>
        )}
        <span
          data-numeric
          className="absolute right-2.5 bottom-2.5 rounded-full bg-black/55 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur-sm"
        >
          {photoCount(album.count)}
        </span>
      </div>
      <div className="min-w-0 px-1">
        <p className={cn("leading-snug font-bold tracking-[-0.015em] text-pretty", variant === "large" ? "text-lg" : "truncate text-[0.95rem]")}>
          {album.title}
        </p>
        <p data-numeric className="text-muted-foreground truncate text-sm">
          <time dateTime={album.event_date}>{albumDateShort(album.event_date)}</time>
          {album.location && variant === "large" ? ` · ${album.location}` : null}
        </p>
      </div>
    </Link>
  );
}
