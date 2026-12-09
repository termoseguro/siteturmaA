import { Skeleton, SkeletonGroup } from "@/components/ui/skeleton";

/** Esqueleto da lista de alunos: título, filtros e cartões. */
export default function Loading() {
  return (
    <SkeletonGroup label="Carregando alunos…" className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-7 w-48" />
        <Skeleton className="h-4 w-72 max-w-full" />
      </div>
      <div className="flex gap-2">
        {[24, 24, 24].map((w, i) => (
          <Skeleton key={i} className="h-7 rounded-full" style={{ width: `${w * 4}px` }} />
        ))}
      </div>
      <div className="flex flex-col gap-3">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="bg-card rounded-xl border p-4">
            <div className="flex items-start gap-4">
              <Skeleton className="size-14 rounded-full" />
              <div className="flex flex-1 flex-col gap-2">
                <Skeleton className="h-5 w-48 max-w-full" />
                <div className="flex gap-1.5">
                  <Skeleton className="h-5 w-24" />
                  <Skeleton className="h-5 w-20" />
                </div>
                <Skeleton className="h-3 w-64 max-w-full" />
              </div>
            </div>
            <div className="mt-3 flex gap-2 border-t border-dashed pt-3">
              <Skeleton className="h-8 w-24" />
              <Skeleton className="h-8 w-24" />
            </div>
          </div>
        ))}
      </div>
    </SkeletonGroup>
  );
}
