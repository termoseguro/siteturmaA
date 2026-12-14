import { Skeleton, SkeletonGroup } from "@/components/ui/skeleton";

/** Esqueleto da Matéria das provas: título, próximas provas e uma matéria com provas. */
export default function Loading() {
  return (
    <SkeletonGroup label="Carregando provas…" className="flex flex-col gap-6">
      <div className="flex flex-col gap-2 pt-1">
        <Skeleton className="h-9 w-64 max-w-full" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      <div className="surface flex flex-col rounded-2xl">
        {Array.from({ length: 2 }, (_, i) => (
          <div key={i} className="flex items-center gap-3 px-4 py-3">
            <Skeleton className="size-11 shrink-0 rounded-xl" />
            <div className="flex flex-1 flex-col gap-1.5">
              <Skeleton className="h-4 w-48 max-w-full" />
              <Skeleton className="h-3 w-32" />
            </div>
          </div>
        ))}
      </div>
      <Skeleton className="h-6 w-40" />
      <div className="surface flex flex-col gap-3 rounded-2xl p-4">
        <div className="flex items-center gap-3">
          <Skeleton className="size-11 shrink-0 rounded-xl" />
          <div className="flex flex-1 flex-col gap-1.5">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-3 w-52 max-w-full" />
          </div>
        </div>
        {[90, 75, 82].map((w, i) => (
          <Skeleton key={i} className="h-3.5" style={{ width: `${w}%` }} />
        ))}
      </div>
    </SkeletonGroup>
  );
}
