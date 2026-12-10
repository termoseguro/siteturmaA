import { Skeleton, SkeletonGroup } from "@/components/ui/skeleton";

/** Esqueleto de Matérias e horários (mesmas formas da página). */
export default function Loading() {
  return (
    <SkeletonGroup label="Carregando matérias e horários…" className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-7 w-40" />
          <Skeleton className="h-4 w-72" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-11 w-36 rounded-xl" />
          <Skeleton className="h-11 w-36 rounded-xl" />
        </div>
      </div>
      {[4, 3].map((rows, i) => (
        <div key={i} className="flex flex-col gap-2">
          <Skeleton className="h-5 w-32" />
          <div className="surface flex flex-col rounded-2xl">
            {Array.from({ length: rows }, (_, j) => (
              <div key={j} className="flex items-center gap-3 px-4 py-3">
                <Skeleton className="size-10 shrink-0 rounded-xl" />
                <div className="flex flex-1 flex-col gap-1.5">
                  <Skeleton className="h-4" style={{ width: `${70 - ((j * 13) % 30)}%` }} />
                  <Skeleton className="h-3 w-32" />
                </div>
                <Skeleton className="size-9 rounded-full" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </SkeletonGroup>
  );
}
