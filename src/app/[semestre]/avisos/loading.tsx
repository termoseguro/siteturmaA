import { Skeleton, SkeletonGroup } from "@/components/ui/skeleton";

/** Esqueleto da lista de avisos: título e uma lista agrupada. */
export default function Loading() {
  return (
    <SkeletonGroup label="Carregando avisos…" className="flex flex-col gap-6">
      <div className="flex flex-col gap-2 pt-1">
        <Skeleton className="h-9 w-32" />
        <Skeleton className="h-4 w-60 max-w-full" />
      </div>
      <div className="surface flex flex-col rounded-2xl">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="flex items-center gap-3 px-4 py-3">
            <Skeleton className="size-10 shrink-0 rounded-full" />
            <div className="flex flex-1 flex-col gap-1.5">
              <Skeleton className="h-4" style={{ width: `${80 - ((i * 17) % 38)}%` }} />
              <Skeleton className="h-3 w-24" />
            </div>
          </div>
        ))}
      </div>
    </SkeletonGroup>
  );
}
