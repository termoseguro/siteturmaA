import { Skeleton, SkeletonGroup } from "@/components/ui/skeleton";

/** Esqueleto da lista de links do painel. */
export default function Loading() {
  return (
    <SkeletonGroup label="Carregando os links…" className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-7 w-44" />
          <Skeleton className="h-4 w-80 max-w-full" />
        </div>
        <Skeleton className="h-11 w-32 rounded-xl" />
      </div>
      {[3, 2].map((rows, i) => (
        <div key={i} className="flex flex-col gap-2">
          <Skeleton className="h-6 w-36" />
          <div className="surface flex flex-col rounded-2xl">
            {Array.from({ length: rows }, (_, j) => (
              <div key={j} className="flex items-center gap-3 px-4 py-3">
                <div className="flex flex-1 flex-col gap-1.5">
                  <Skeleton className="h-4" style={{ width: `${62 - ((j * 11) % 25)}%` }} />
                  <Skeleton className="h-3 w-28" />
                </div>
                <Skeleton className="h-9 w-40 rounded-lg" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </SkeletonGroup>
  );
}
