import { Skeleton, SkeletonGroup } from "@/components/ui/skeleton";

/** Esqueleto da lista de alunos: título, filtro segmentado e cartões. */
export default function Loading() {
  return (
    <SkeletonGroup label="Carregando alunos…" className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-4 w-72 max-w-full" />
      </div>
      <Skeleton className="h-12 rounded-xl" />
      <div className="flex flex-col gap-3">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="surface rounded-2xl p-4">
            <div className="flex items-start gap-3.5">
              <Skeleton className="size-14 rounded-full" />
              <div className="flex flex-1 flex-col gap-2">
                <Skeleton className="h-5 w-48 max-w-full" />
                <div className="flex gap-1.5">
                  <Skeleton className="h-5 w-24 rounded-full" />
                  <Skeleton className="h-5 w-20 rounded-full" />
                </div>
                <Skeleton className="h-3 w-40 max-w-full" />
              </div>
            </div>
            <div className="mt-4 flex gap-2 border-t pt-3">
              <Skeleton className="h-11 w-28 rounded-xl" />
              <Skeleton className="h-11 w-28 rounded-xl" />
            </div>
          </div>
        ))}
      </div>
    </SkeletonGroup>
  );
}
