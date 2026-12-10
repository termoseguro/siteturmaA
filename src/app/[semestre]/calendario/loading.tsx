import { Skeleton, SkeletonGroup } from "@/components/ui/skeleton";

/** Esqueleto da agenda: título, contagem, botão do celular, filtros e dias. */
export default function Loading() {
  return (
    <SkeletonGroup label="Carregando a agenda…" className="flex flex-col gap-6">
      <div className="flex flex-col gap-2 pt-1">
        <Skeleton className="h-9 w-36" />
        <Skeleton className="h-4 w-64" />
      </div>
      <Skeleton className="h-28 rounded-3xl" />
      <Skeleton className="h-16 rounded-2xl" />
      <div className="flex flex-col gap-4">
        <Skeleton className="h-12 rounded-xl" />
        <div className="flex gap-2">
          {[56, 64, 72, 70, 84].map((w, i) => (
            <Skeleton key={i} className="h-9 shrink-0 rounded-full" style={{ width: w }} />
          ))}
        </div>
        {[2, 1, 3].map((rows, i) => (
          <div key={i} className="flex flex-col gap-2">
            <Skeleton className="h-5 w-44" />
            <div className="surface flex flex-col rounded-2xl">
              {Array.from({ length: rows }, (_, j) => (
                <div key={j} className="flex items-center gap-3 px-4 py-3">
                  <Skeleton className="size-11 shrink-0 rounded-xl" />
                  <div className="flex flex-1 flex-col gap-1.5">
                    <Skeleton className="h-4" style={{ width: `${74 - ((j * 19) % 30)}%` }} />
                    <Skeleton className="h-3 w-24" />
                  </div>
                  <Skeleton className="h-5 w-14 rounded-full" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </SkeletonGroup>
  );
}
