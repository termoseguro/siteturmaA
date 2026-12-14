import Link from "next/link";
import { AtSign, Heart, UserRound } from "lucide-react";

import { HeroCard, HeroInset } from "@/components/brand/hero-card";
import { SectionHeading } from "@/components/brand/section-heading";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { UnmatchButton } from "./crush-client";

export const DAILY_POKES = 10;

/** Herói: cutucadas que restam hoje (corações) e quantas pessoas te cutucaram em segredo. */
export function CrushHero({ left, admirers }: { left: number; admirers: number }) {
  return (
    <HeroCard className="flex flex-col gap-4 p-5">
      <div className="flex flex-col gap-2">
        <p className="text-lg leading-snug font-bold tracking-[-0.02em] text-balance">
          {left > 0 ? (
            <>
              Você ainda tem <span data-numeric>{left}</span> {left === 1 ? "cutucada" : "cutucadas"} hoje
            </>
          ) : (
            "Suas cutucadas de hoje acabaram"
          )}
        </p>
        <div className="flex gap-1" role="img" aria-label={`${left} de ${DAILY_POKES} cutucadas restantes`}>
          {Array.from({ length: DAILY_POKES }, (_, i) => (
            <Heart key={i} aria-hidden className={cn("size-5", i < left ? "fill-white text-white" : "text-white/35")} strokeWidth={2} />
          ))}
        </div>
      </div>
      <HeroInset className="px-4 py-3 text-sm text-pretty">
        {admirers > 0 ? (
          <>
            <strong data-numeric className="font-extrabold">
              {admirers} {admirers === 1 ? "pessoa" : "pessoas"}
            </strong>{" "}
            {admirers === 1 ? "te cutucou" : "te cutucaram"} em segredo. Cutuque quem você curte: se for recíproco, vira match.
          </>
        ) : (
          "Nenhuma cutucada nova por enquanto. Cutucadas renovam todo dia à meia-noite."
        )}
      </HeroInset>
    </HeroCard>
  );
}

export type CrushMatch = { id: string; name: string; avatarUrl: string | null; instagram: string | null };

/** Matches em carrossel: foto com anel da marca e o caminho para conversar. */
export function CrushMatches({ semestre, matches }: { semestre: string; matches: CrushMatch[] }) {
  if (!matches.length) return null;
  return (
    <section id="matches" className="flex scroll-mt-20 flex-col gap-3">
        <SectionHeading title={`Matches (${matches.length})`} />
        <ul className="-mx-5 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-1 [scrollbar-width:none]">
          {matches.map((m) => (
            <li key={m.id} className="surface squircle relative flex w-40 shrink-0 snap-start flex-col items-center gap-2.5 rounded-3xl p-4 text-center">
              <span className="bg-brand inline-flex rounded-full p-[3px]">
                <Avatar name={m.name} src={m.avatarUrl} size="xl" decorative className="ring-card ring-[3px]" />
              </span>
              <p className="w-full truncate font-bold" title={m.name}>
                {m.name}
              </p>
              {m.instagram ? (
                <a
                  href={`https://instagram.com/${m.instagram}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="bg-primary text-primary-foreground focus-visible:ring-ring/40 inline-flex h-9 w-full items-center justify-center gap-1 rounded-xl text-sm font-bold outline-none focus-visible:ring-[3px]"
                >
                  <AtSign className="size-4" aria-hidden /> Instagram
                </a>
              ) : (
                <Link
                  href={`/${semestre}/carometro`}
                  className="bg-secondary text-primary focus-visible:ring-ring/40 inline-flex h-9 w-full items-center justify-center gap-1 rounded-xl text-sm font-bold outline-none focus-visible:ring-[3px]"
                >
                  <UserRound className="size-4" aria-hidden /> Carômetro
                </Link>
              )}
              <UnmatchButton id={m.id} name={m.name} />
            </li>
          ))}
        </ul>
      </section>
  );
}
