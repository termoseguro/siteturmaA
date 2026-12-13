import { Skeleton, SkeletonGroup } from "@/components/ui/skeleton";

/** Esqueleto de Mensalidades: título, destaque do semestre e a tabela. */
export default function Loading() {
  return (
    <SkeletonGroup label="Carregando as mensalidades…" className="flex flex-col gap-7">
      <div className="flex flex-col gap-2 pt-1">
        <Skeleton className="h-9 w-48" />
        <Skeleton className="h-4 w-72" />
      </div>
      <Skeleton className="h-48 rounded-3xl" />
      <div className="flex flex-col gap-3">
        <Skeleton className="h-6 w-44" />
        <div className="surface flex flex-col gap-3 rounded-3xl p-4">
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="h-9" />
          ))}
        </div>
      </div>
    </SkeletonGroup>
  );
}
