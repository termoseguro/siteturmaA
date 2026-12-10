import { ArrowUpRight, ChevronDown, ExternalLink, ListChecks } from "lucide-react";

import { StepsText } from "@/components/links/steps-text";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type QuickLink = {
  id: string;
  title: string;
  url: string | null;
  body_md: string | null;
};

/** "drive.google.com", "secretaria@…" ou o próprio texto, para o subtítulo. */
export function linkHost(url: string): string {
  if (url.startsWith("mailto:")) return url.slice(7);
  if (url.startsWith("tel:")) return url.slice(4);
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

const isWeb = (url: string) => /^https?:\/\//i.test(url);

const rowBase = "flex min-h-14 items-center gap-3 py-3 pr-4 pl-4";

/**
 * Linha de link rápido dentro de <List>.
 * - Só URL: abre direto (nova aba).
 * - Com passo a passo: expande no toque (<details>, funciona sem JavaScript) e mostra o botão do link.
 */
export function LinkRow({ link, tone }: { link: QuickLink; tone: string }) {
  const tile = cn("grid size-10 place-items-center rounded-full [&_svg]:size-[1.1rem]", tone);
  if (!link.body_md && link.url) {
    return (
      <li className="not-first:border-t">
        <a
          href={link.url}
          target={isWeb(link.url) ? "_blank" : undefined}
          rel="noopener noreferrer"
          className={`${rowBase} hover:bg-accent/70 active:bg-accent focus-visible:bg-accent transition-colors outline-none`}
        >
          <span className={cn(tile, "shrink-0")}>
            <ArrowUpRight strokeWidth={1.9} aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[0.95rem] leading-snug font-semibold text-pretty">{link.title}</span>
            <span className="text-muted-foreground mt-0.5 block truncate text-[0.8rem]">{linkHost(link.url)}</span>
          </span>
          {isWeb(link.url) ? <span className="sr-only">(abre em nova aba)</span> : null}
        </a>
      </li>
    );
  }

  return (
    <li className="not-first:border-t">
      <details className="group/ln">
        <summary
          className={`${rowBase} hover:bg-accent/70 focus-visible:bg-accent cursor-pointer list-none transition-colors outline-none [&::-webkit-details-marker]:hidden`}
        >
          <span className={cn(tile, "shrink-0")}>
            <ListChecks strokeWidth={1.9} aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[0.95rem] leading-snug font-semibold text-pretty">{link.title}</span>
            <span className="text-muted-foreground mt-0.5 block text-[0.8rem]">
              Passo a passo{link.url ? " e link" : ""}
            </span>
          </span>
          <ChevronDown
            className="text-muted-foreground/70 size-4 shrink-0 transition-transform duration-200 group-open/ln:rotate-180"
            aria-hidden
          />
        </summary>
        <div className="flex flex-col gap-4 pr-4 pb-4 pl-[4.25rem]">
          {link.body_md ? <StepsText text={link.body_md} /> : null}
          {link.url ? (
            <Button asChild variant="outline" size="sm" className="self-start">
              <a href={link.url} target={isWeb(link.url) ? "_blank" : undefined} rel="noopener noreferrer">
                <ExternalLink aria-hidden /> Abrir {linkHost(link.url)}
              </a>
            </Button>
          ) : null}
        </div>
      </details>
    </li>
  );
}
