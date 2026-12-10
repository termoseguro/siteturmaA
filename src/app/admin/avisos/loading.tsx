import { Skeleton, SkeletonGroup } from "@/components/ui/skeleton";

/** Esqueleto da lista de avisos do painel. */
export default function Loading() {
  return (
    <SkeletonGroup label="Carregando avisos…" className="flex flex-col gap-5">
      <div className="flex items-end justify-between gap-3">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-7 w-28" />
          <Skeleton className="h-4 w-64 max-w-full" />
        </div>
        <Skeleton className="h-11 w-32 rounded-xl" />
      </div>
      <div className="flex gap-2">
        {[120, 116, 120].map((w, i) => (
          <Skeleton key={i} className="h-11 rounded-full" style={{ width: w }} />
        ))}
      </div>
      <div className="surface flex flex-col rounded-2xl">
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="flex items-center gap-3 px-4 py-3">
            <Skeleton className="size-10 shrink-0 rounded-full" />
            <div className="flex flex-1 flex-col gap-1.5">
              <Skeleton className="h-4" style={{ width: `${76 - ((i * 19) % 34)}%` }} />
              <Skeleton className="h-3 w-32" />
            </div>
            <Skeleton className="h-5 w-16 rounded-full" />
          </div>
        ))}
      </div>
    </SkeletonGroup>
  );
}
