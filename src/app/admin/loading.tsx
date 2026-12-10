import { Skeleton, SkeletonGroup } from "@/components/ui/skeleton";

/** Esqueleto da visão geral: cartões de números, pendentes e os painéis. */
export default function Loading() {
  return (
    <SkeletonGroup label="Carregando a sala do delegado…" className="flex flex-col gap-8">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="surface flex min-h-32 flex-col justify-between rounded-2xl p-4">
            <Skeleton className="size-9 rounded-xl" />
            <div className="flex flex-col gap-2">
              <Skeleton className="h-8 w-14" />
              <Skeleton className="h-3 w-24" />
            </div>
          </div>
        ))}
      </div>
      <div className="flex flex-col gap-3">
        <Skeleton className="h-6 w-56" />
        <div className="surface flex flex-col rounded-2xl">
          {Array.from({ length: 3 }, (_, i) => (
            <div key={i} className="flex min-h-14 items-center gap-3 px-4">
              <Skeleton className="size-9 rounded-full" />
              <Skeleton className="h-4 flex-1" />
              <Skeleton className="h-9 w-24 rounded-lg" />
            </div>
          ))}
        </div>
      </div>
      <div className="grid gap-x-4 gap-y-8 md:grid-cols-2">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="flex flex-col gap-3">
            <Skeleton className="h-6 w-44" />
            <div className="surface flex flex-col gap-4 rounded-2xl p-5">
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
          </div>
        ))}
      </div>
    </SkeletonGroup>
  );
}
