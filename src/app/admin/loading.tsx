import { Skeleton, SkeletonGroup } from "@/components/ui/skeleton";

/** Esqueleto da visão geral: número da turma, pendentes e os cartões de métricas. */
export default function Loading() {
  return (
    <SkeletonGroup label="Carregando a sala do delegado…" className="flex flex-col gap-6">
      <div className="grid gap-4 md:grid-cols-[1fr_1.2fr]">
        <div className="flex flex-col justify-between gap-4 py-1">
          <div className="flex flex-col gap-2">
            <Skeleton className="h-3 w-24" />
            <div className="flex items-end gap-3">
              <Skeleton className="h-14 w-24" />
              <Skeleton className="h-5 w-36" />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {Array.from({ length: 3 }, (_, i) => (
              <Skeleton key={i} className="h-16 rounded-lg" />
            ))}
          </div>
        </div>
        <div className="bg-card flex flex-col gap-3 rounded-xl border p-4">
          <Skeleton className="h-3 w-28" />
          <Skeleton className="h-5 w-52" />
          {Array.from({ length: 3 }, (_, i) => (
            <div key={i} className="flex items-center gap-3">
              <Skeleton className="size-9 rounded-full" />
              <Skeleton className="h-4 flex-1" />
              <Skeleton className="h-8 w-20" />
            </div>
          ))}
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="bg-card flex flex-col gap-4 rounded-xl border p-5">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-5 w-40" />
            {Array.from({ length: 3 }, (_, j) => (
              <div key={j} className="flex flex-col gap-1.5">
                <div className="flex justify-between">
                  <Skeleton className="h-3.5 w-28" />
                  <Skeleton className="h-3.5 w-10" />
                </div>
                <Skeleton className="h-2 rounded-full" style={{ width: `${90 - j * 25}%` }} />
              </div>
            ))}
          </div>
        ))}
      </div>
    </SkeletonGroup>
  );
}
