import { Skeleton, SkeletonGroup } from "@/components/ui/skeleton";

/** Esqueleto da home do semestre: saudação, próximos eventos e últimos avisos. */
export default function Loading() {
  return (
    <SkeletonGroup label="Carregando o semestre…" className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-8 w-56" />
      </div>
      {[5, 3].map((rows, i) => (
        <div key={i} className="bg-card flex flex-col gap-4 rounded-xl border py-5">
          <div className="flex items-center justify-between px-5">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-4 w-16" />
          </div>
          <div className="flex flex-col divide-y px-5">
            {Array.from({ length: rows }, (_, j) => (
              <div key={j} className="flex items-start justify-between gap-3 py-2.5">
                <div className="flex flex-1 flex-col gap-1.5">
                  <Skeleton className="h-4" style={{ width: `${80 - ((j * 17) % 40)}%` }} />
                  {i === 0 ? <Skeleton className="h-3 w-40" /> : null}
                </div>
                <Skeleton className="h-5 w-14" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </SkeletonGroup>
  );
}
