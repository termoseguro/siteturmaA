import { Skeleton, SkeletonGroup } from "@/components/ui/skeleton";

/** Esqueleto de Utilidades: título e grupos de links por categoria. */
export default function Loading() {
  return (
    <SkeletonGroup label="Carregando os links…" className="flex flex-col gap-7">
      <div className="flex flex-col gap-2 pt-1">
        <Skeleton className="h-9 w-44" />
        <Skeleton className="h-4 w-72" />
      </div>
      {[3, 2, 2].map((rows, i) => (
        <div key={i} className="flex flex-col gap-3">
          <div className="flex items-center gap-3 px-1">
            <Skeleton className="size-9 rounded-xl" />
            <div className="flex flex-col gap-1.5">
              <Skeleton className="h-5 w-32" />
              <Skeleton className="h-3 w-48" />
            </div>
          </div>
          <div className="surface flex flex-col rounded-2xl">
            {Array.from({ length: rows }, (_, j) => (
              <div key={j} className="flex items-center gap-3 px-4 py-3">
                <Skeleton className="size-10 shrink-0 rounded-full" />
                <div className="flex flex-1 flex-col gap-1.5">
                  <Skeleton className="h-4" style={{ width: `${66 - ((j * 17) % 30)}%` }} />
                  <Skeleton className="h-3 w-24" />
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </SkeletonGroup>
  );
}
