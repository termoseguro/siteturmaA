import { cn } from "@/lib/utils";

/**
 * Capa do álbum da turma: capa dura verde com lombada, filete mostarda
 * e páginas aparecendo por trás. Puramente visual; o título é o <h1> da página.
 */
export function AlbumCover({
  name,
  since,
  compact,
  className,
}: {
  name: string;
  /** Semestre de início da turma, ex.: "2026.2". */
  since: string;
  /** Versão menor, para telas secundárias (ex.: digitar o código). */
  compact?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("relative mr-3", className)}>
      {/* Páginas do álbum aparecendo pela borda */}
      <div aria-hidden className="surface absolute inset-y-3 -right-3 left-6 rounded-r-2xl" />
      <div aria-hidden className="surface absolute inset-y-1.5 -right-1.5 left-3 rounded-r-2xl" />

      <div
        className={cn(
          "bg-primary text-primary-foreground relative overflow-hidden rounded-l-md rounded-r-2xl shadow-[0_18px_40px_-16px_rgb(0_0_0/0.45)]",
          compact ? "px-7 py-6" : "px-8 pt-9 pb-8",
        )}
      >
        {/* Lombada */}
        <div aria-hidden className="absolute inset-y-0 left-0 w-3.5 bg-black/20 shadow-[inset_-1px_0_0_rgb(255_255_255/0.15)]" />
        {/* Filete dourado/mostarda em volta, como capa gravada */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-2.5 left-6 rounded-xl border border-highlight/55"
        />
        {/* Textura sutil de tecido */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[0.07] [background-image:repeating-linear-gradient(45deg,currentColor_0_1px,transparent_1px_6px)]"
        />

        <div className="relative pl-2">
          <p className="text-[0.7rem] font-medium tracking-[0.32em] uppercase opacity-80">Álbum da turma</p>
          <h1 className={cn("font-display leading-[0.95] text-balance", compact ? "mt-3 text-4xl" : "mt-8 text-6xl")}>{name}</h1>
          <div className="mt-4 flex items-center gap-3">
            <span aria-hidden className="h-0.5 w-10 rounded-full bg-highlight" />
            <p className="font-display text-lg italic opacity-90">
              desde <span className="tabular-nums not-italic">{since}</span>
            </p>
          </div>
        </div>

        {!compact ? (
          <Seal
            top="Fronteira"
            bottom="BR · PY"
            className="absolute right-5 bottom-5 text-highlight opacity-80"
          />
        ) : null}
      </div>
    </div>
  );
}

/** Selo redondo (tipo carimbo de correio), decorativo. */
function Seal({ top, bottom, className }: { top: string; bottom: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex size-20 rotate-12 flex-col items-center justify-center rounded-full border-2 border-dashed border-current text-center leading-none select-none",
        className,
      )}
    >
      <span className="text-[0.6rem] font-semibold tracking-[0.2em] uppercase">{top}</span>
      <span className="my-1 h-px w-10 bg-current opacity-60" />
      <span className="font-display text-sm italic">{bottom}</span>
    </span>
  );
}
