import { Skeleton, SkeletonGroup } from "@/components/ui/skeleton";

/** Esqueleto do carômetro: título, busca, chips e a grade de fotos. */
export default function Loading() {
  return (
    <SkeletonGroup label="Carregando o carômetro…" className="flex flex-col gap-5">
      <div className="flex flex-col gap-2 pt-1">
        <Skeleton className="h-9 w-44" />
        <Skeleton className="h-4 w-64 max-w-full" />
      </div>
      <div className="flex flex-col gap-3">
        <Skeleton className="h-11 rounded-xl" />
        <div className="flex gap-2 overflow-hidden">
          {[84, 84, 84, 112, 92].map((w, i) => (
            <Skeleton key={i} className="h-11 shrink-0 rounded-full" style={{ width: w }} />
          ))}
        </div>
        <div className="flex items-center justify-between">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-11 w-40 rounded-xl" />
        </div>
      </div>
      <div className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-x-3 gap-y-5 sm:grid-cols-[repeat(3,minmax(0,1fr))]">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="flex flex-col gap-2">
            <Skeleton className="aspect-square w-full rounded-[1.4rem]" />
            <Skeleton className="h-4" style={{ width: `${72 - ((i * 13) % 30)}%` }} />
            <Skeleton className="h-3 w-16" />
          </div>
        ))}
      </div>
    </SkeletonGroup>
  );
}
