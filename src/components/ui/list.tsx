import type * as React from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * Lista agrupada (estilo "inset grouped" do iOS): uma superfície com linhas
 * separadas por fios finos que começam depois do ícone.
 *
 * <List>
 *   <ListItem href="/x" leading={<Icon />} title="Título" subtitle="Detalhe" trailing={<Badge />} />
 * </List>
 */
function List({ className, ...props }: React.ComponentProps<"ul">) {
  return (
    <ul
      data-slot="list"
      className={cn("surface squircle flex flex-col overflow-hidden rounded-2xl", className)}
      {...props}
    />
  );
}

function ListItem({
  href,
  leading,
  title,
  subtitle,
  trailing,
  chevron,
  className,
}: {
  href?: string;
  leading?: React.ReactNode;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  trailing?: React.ReactNode;
  /** Mostra a setinha à direita. Padrão: só quando há `href`. */
  chevron?: boolean;
  className?: string;
}) {
  const showChevron = chevron ?? Boolean(href);
  const content = (
    <>
      {leading ? <span className="shrink-0">{leading}</span> : null}
      <span
        className={cn(
          "flex min-w-0 flex-1 items-center gap-3 self-stretch py-3 pr-4",
          // Fio fino entre linhas, alinhado ao texto (não ao ícone).
          "group-not-first/li:border-t",
        )}
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[0.95rem] leading-snug font-semibold">{title}</span>
          {subtitle ? (
            <span className="text-muted-foreground mt-0.5 block truncate text-[0.8rem] leading-snug">{subtitle}</span>
          ) : null}
        </span>
        {trailing ? <span className="shrink-0">{trailing}</span> : null}
        {showChevron ? <ChevronRight className="text-muted-foreground size-4 shrink-0" aria-hidden /> : null}
      </span>
    </>
  );

  const row = "flex min-h-14 items-center gap-3 pl-4";
  return (
    <li className={cn("group/li", className)}>
      {href ? (
        <Link
          href={href}
          className={cn(
            row,
            "hover:bg-accent/70 active:bg-accent focus-visible:bg-accent focus-visible:ring-ring/40 transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-inset",
          )}
        >
          {content}
        </Link>
      ) : (
        <div className={row}>{content}</div>
      )}
    </li>
  );
}

export { List, ListItem };
