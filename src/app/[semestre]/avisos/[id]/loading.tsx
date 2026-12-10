import { Skeleton, SkeletonGroup } from "@/components/ui/skeleton";

/** Esqueleto do aviso: voltar, ícone, título, data e o corpo. */
export default function Loading() {
  return (
    <SkeletonGroup label="Carregando aviso…" className="flex flex-col gap-6">
      <Skeleton className="h-6 w-20" />
      <div className="flex flex-col gap-4">
        <Skeleton className="size-12 rounded-full" />
        <Skeleton className="h-8 w-4/5" />
        <Skeleton className="h-4 w-48" />
      </div>
      <div className="surface flex flex-col gap-3 rounded-2xl px-5 py-5">
        {[96, 88, 92, 60, 0, 90, 74].map((w, i) =>
          w ? <Skeleton key={i} className="h-4" style={{ width: `${w}%` }} /> : <span key={i} className="h-2" />,
        )}
      </div>
    </SkeletonGroup>
  );
}
