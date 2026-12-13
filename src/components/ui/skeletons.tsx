import type * as React from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/*
 * Moldes de carregamento reutilizáveis para os `loading.tsx`. Cada um imita a
 * forma de um padrão real do portal (large title, lista agrupada, cartão de
 * feed, tela de detalhe) para que a troca skeleton → conteúdo não "pule".
 * Envolva sempre com <SkeletonGroup label="Carregando …"> (anuncia o status).
 */

/** Larguras "naturais" para linhas de texto, sem aleatoriedade (evita hydration mismatch). */
const widthAt = (i: number, max = 80, spread = 36) => `${max - ((i * 17) % spread)}%`;

/** Linhas de parágrafo com larguras variadas. */
function TextLinesSkeleton({ lines = 3, className }: { lines?: number; className?: string }) {
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} className="h-4" style={{ width: i === lines - 1 ? "55%" : widthAt(i, 96, 14) }} />
      ))}
    </div>
  );
}

/** Imita o <PageHeader>: large title, descrição em até 2 linhas e (opcional) o botão de ação. */
function PageHeaderSkeleton({
  titleWidth = "w-44",
  description = true,
  action = false,
  className,
}: {
  titleWidth?: string;
  description?: boolean;
  action?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-2 pt-1", className)}>
      <Skeleton className={cn("h-9 max-w-full", titleWidth)} />
      {description ? (
        <div className="flex flex-col gap-1.5">
          <Skeleton className="h-4 w-full max-w-md" />
          <Skeleton className="h-4 w-3/5 max-w-xs" />
        </div>
      ) : null}
      {action ? <Skeleton className="mt-3 h-11 w-40 rounded-xl" /> : null}
    </div>
  );
}

/** Imita o link "‹ Voltar" no topo das telas de detalhe. */
function BackLinkSkeleton({ className }: { className?: string }) {
  return <Skeleton className={cn("h-5 w-24", className)} />;
}

/** Título de seção (<SectionHeading>). */
function SectionTitleSkeleton({ className }: { className?: string }) {
  return <Skeleton className={cn("h-6 w-40", className)} />;
}

/** Imita <List>/<ListItem>: superfície agrupada com linhas de ícone + título + apoio. */
function ListSkeleton({
  rows = 5,
  leading = "square",
  trailing = false,
  className,
}: {
  rows?: number;
  leading?: "square" | "circle" | "none";
  trailing?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("surface squircle flex flex-col overflow-hidden rounded-2xl", className)}>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex min-h-14 items-center gap-3 px-4 py-3">
          {leading === "none" ? null : (
            <Skeleton className={cn("size-10 shrink-0", leading === "circle" ? "rounded-full" : "rounded-xl")} />
          )}
          <div className="flex flex-1 flex-col gap-1.5">
            <Skeleton className="h-4" style={{ width: widthAt(i) }} />
            <Skeleton className="h-3 w-28" />
          </div>
          {trailing ? <Skeleton className="h-5 w-16 rounded-full" /> : null}
        </div>
      ))}
    </div>
  );
}

/**
 * Pilha de cartões grandes (vaquinhas, compras, reuniões, benefícios...):
 * ícone/miniatura à esquerda, título em até 2 linhas, metadados e barra opcional.
 */
function CardListSkeleton({
  count = 3,
  media = "icon",
  progress = false,
  className,
}: {
  count?: number;
  /** icon = quadrado 48px; thumb = miniatura 80px; date = bloco de data; none = sem mídia. */
  media?: "icon" | "thumb" | "date" | "none";
  progress?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-3", className)}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="squircle bg-card shadow-card flex gap-3 rounded-3xl border p-4">
          {media === "icon" ? <Skeleton className="size-12 shrink-0 rounded-2xl" /> : null}
          {media === "thumb" ? <Skeleton className="-m-1 size-20 shrink-0 rounded-2xl" /> : null}
          {media === "date" ? <Skeleton className="size-14 shrink-0 rounded-2xl" /> : null}
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <Skeleton className="h-4" style={{ width: widthAt(i, 85, 30) }} />
            <div className="flex gap-3">
              <Skeleton className="h-3.5 w-20" />
              <Skeleton className="h-3.5 w-24" />
            </div>
            {progress ? <Skeleton className="mt-1 h-1.5 w-full rounded-full" /> : <Skeleton className="h-3 w-1/2" />}
          </div>
        </div>
      ))}
    </div>
  );
}

/** Um post do mural: avatar + nome/tempo, texto, foto opcional e a barra de ações. */
function PostSkeleton({ photo = false, lines = 3 }: { photo?: boolean; lines?: number }) {
  return (
    <div className="squircle bg-card shadow-card flex flex-col gap-3 rounded-3xl border p-4">
      <div className="flex items-center gap-3">
        <Skeleton className="size-10 shrink-0 rounded-full" />
        <div className="flex flex-1 flex-col gap-1.5">
          <Skeleton className="h-4 w-36" />
          <Skeleton className="h-3 w-16" />
        </div>
      </div>
      <TextLinesSkeleton lines={lines} />
      {photo ? <Skeleton className="aspect-[4/3] w-full rounded-2xl" /> : null}
      <div className="flex gap-4 pt-1">
        <Skeleton className="h-5 w-12" />
        <Skeleton className="h-5 w-20" />
      </div>
    </div>
  );
}

/** Feed do mural: vários posts, alternando com e sem foto. */
function FeedSkeleton({ count = 3, className }: { count?: number; className?: string }) {
  return (
    <div className={cn("flex flex-col gap-3", className)}>
      {Array.from({ length: count }, (_, i) => (
        <PostSkeleton key={i} photo={i % 2 === 1} lines={i % 2 === 1 ? 2 : 3} />
      ))}
    </div>
  );
}

/** Fileira de chips de filtro com rolagem horizontal. */
function ChipsSkeleton({ count = 5, className }: { count?: number; className?: string }) {
  return (
    <div className={cn("flex gap-2 overflow-hidden", className)}>
      {Array.from({ length: count }, (_, i) => (
        <Skeleton key={i} className="h-9 shrink-0 rounded-full" style={{ width: `${4.5 + ((i * 3) % 4)}rem` }} />
      ))}
    </div>
  );
}

/** Controle segmentado (abas do mural, filtros de demandas). */
function SegmentedSkeleton({ segments = 2, className }: { segments?: number; className?: string }) {
  return (
    <div className={cn("bg-muted grid gap-1 rounded-2xl p-1", className)} style={{ gridTemplateColumns: `repeat(${segments}, minmax(0, 1fr))` }}>
      {Array.from({ length: segments }, (_, i) => (
        <div key={i} className={cn("grid min-h-11 place-items-center rounded-xl", i === 0 && "bg-card shadow-card")}>
          <Skeleton className="h-3.5 w-16" />
        </div>
      ))}
    </div>
  );
}

/** Grade de cartões com foto 4:3 (classificados). */
function TileGridSkeleton({ count = 6, className }: { count?: number; className?: string }) {
  return (
    <div className={cn("grid grid-cols-2 gap-3 sm:grid-cols-3", className)}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="squircle bg-card shadow-card flex flex-col overflow-hidden rounded-2xl border">
          <Skeleton className="aspect-[4/3] w-full rounded-none" />
          <div className="flex flex-col gap-1.5 p-3">
            <Skeleton className="h-3 w-16" />
            <Skeleton className="h-4" style={{ width: widthAt(i, 90, 30) }} />
            <Skeleton className="mt-1 h-3.5 w-14" />
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * Tela de detalhe: voltar, mídia opcional, selos, título grande, linha de destaque
 * (preço/valor), parágrafo e, por fim, os blocos passados como `children`.
 */
function DetailSkeleton({
  media,
  badges = 1,
  highlight = false,
  meta = true,
  paragraph = 3,
  children,
  className,
}: {
  /** "photo" = foto 4:3; "banner" = faixa 2:1 (ícone da categoria). */
  media?: "photo" | "banner";
  badges?: number;
  highlight?: boolean;
  meta?: boolean;
  paragraph?: number;
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-5", className)}>
      <BackLinkSkeleton />
      {media ? <Skeleton className={cn("w-full rounded-3xl", media === "photo" ? "aspect-[4/3]" : "aspect-[2/1]")} /> : null}
      <div className="flex flex-col gap-2">
        {badges > 0 ? (
          <div className="flex gap-1.5">
            {Array.from({ length: badges }, (_, i) => (
              <Skeleton key={i} className="h-5 w-20 rounded-full" />
            ))}
          </div>
        ) : null}
        <Skeleton className="h-8 w-4/5" />
        {highlight ? <Skeleton className="h-7 w-36" /> : null}
        {meta ? <Skeleton className="h-4 w-44" /> : null}
      </div>
      {paragraph > 0 ? <TextLinesSkeleton lines={paragraph} /> : null}
      {children}
    </div>
  );
}

/** Bloco de superfície genérico (formulário, prestação de contas, ata...). */
function PanelSkeleton({ lines = 3, title = true, className }: { lines?: number; title?: boolean; className?: string }) {
  return (
    <div className={cn("surface squircle flex flex-col gap-4 rounded-3xl p-5", className)}>
      {title ? <Skeleton className="h-6 w-44" /> : null}
      <TextLinesSkeleton lines={lines} />
    </div>
  );
}

/** Formulário: pares rótulo + campo (44px) e o botão de enviar no fim. */
function FormSkeleton({ fields = 5, textarea = true, className }: { fields?: number; textarea?: boolean; className?: string }) {
  return (
    <div className={cn("flex flex-col gap-5", className)}>
      {Array.from({ length: fields }, (_, i) => (
        <div key={i} className="flex flex-col gap-2">
          <Skeleton className="h-4" style={{ width: `${5 + ((i * 3) % 5)}rem` }} />
          <Skeleton className={cn("w-full rounded-xl", textarea && i === 1 ? "h-24" : "h-11")} />
        </div>
      ))}
      <Skeleton className="h-11 w-full rounded-xl" />
    </div>
  );
}

export {
  BackLinkSkeleton,
  FormSkeleton,
  CardListSkeleton,
  ChipsSkeleton,
  DetailSkeleton,
  FeedSkeleton,
  ListSkeleton,
  PageHeaderSkeleton,
  PanelSkeleton,
  PostSkeleton,
  SectionTitleSkeleton,
  SegmentedSkeleton,
  TextLinesSkeleton,
  TileGridSkeleton,
};
