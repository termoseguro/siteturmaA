import { Skeleton, SkeletonGroup } from "@/components/ui/skeleton";

/** Esqueleto de semestres: cartão do semestre com os grupos práticos. */
export default function Loading() {
  return (
    <SkeletonGroup label="Carregando semestres…" className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-7 w-56" />
        <Skeleton className="h-4 w-96 max-w-full" />
      </div>
      {Array.from({ length: 2 }, (_, i) => (
        <div key={i} className="surface flex flex-col gap-4 rounded-2xl p-5">
          <div className="flex items-start gap-4">
            <Skeleton className="size-14 rounded-2xl" />
            <div className="flex flex-col gap-2">
              <Skeleton className="h-5 w-52" />
              <Skeleton className="h-3.5 w-40" />
            </div>
          </div>
          <div className="grid gap-2 border-t pt-4">
            {Array.from({ length: 3 }, (_, j) => (
              <Skeleton key={j} className="h-11 rounded-lg" />
            ))}
          </div>
          <Skeleton className="h-9" />
        </div>
      ))}
    </SkeletonGroup>
  );
}
