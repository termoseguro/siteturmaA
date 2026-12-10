import { Skeleton, SkeletonGroup } from "@/components/ui/skeleton";

/** Esqueleto da home do semestre: saudação, herói, atalhos e listas (mesmas formas da página). */
export default function Loading() {
  return (
    <SkeletonGroup label="Carregando o semestre…" className="flex flex-col gap-8">
      <div className="flex items-center justify-between gap-4 pt-1">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-4 w-36" />
          <Skeleton className="h-8 w-52" />
        </div>
        <Skeleton className="size-14 rounded-full" />
      </div>
      <Skeleton className="h-52 rounded-3xl" />
      <div className="-mt-1 grid grid-cols-4 gap-2">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="flex flex-col items-center gap-2 py-1">
            <Skeleton className="size-15 rounded-[1.15rem]" />
            <Skeleton className="h-3 w-14" />
          </div>
        ))}
      </div>
      {[3, 4].map((rows, i) => (
        <div key={i} className="flex flex-col gap-3">
          <Skeleton className="h-6 w-40" />
          <div className="surface flex flex-col rounded-2xl">
            {Array.from({ length: rows }, (_, j) => (
              <div key={j} className="flex items-center gap-3 px-4 py-3">
                <Skeleton className="size-11 shrink-0 rounded-xl" />
                <div className="flex flex-1 flex-col gap-1.5">
                  <Skeleton className="h-4" style={{ width: `${78 - ((j * 17) % 36)}%` }} />
                  <Skeleton className="h-3 w-28" />
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </SkeletonGroup>
  );
}
