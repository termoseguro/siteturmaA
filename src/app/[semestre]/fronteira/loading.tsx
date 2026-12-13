import { Skeleton, SkeletonGroup } from "@/components/ui/skeleton";

/** Esqueleto de Câmbio e ponte: título, cotações, conversor e o player. */
export default function Loading() {
  return (
    <SkeletonGroup label="Carregando a cotação…" className="flex flex-col gap-8">
      <div className="flex flex-col gap-2 pt-1">
        <Skeleton className="h-9 w-56" />
        <Skeleton className="h-4 w-72" />
      </div>
      <div className="flex flex-col gap-3">
        <Skeleton className="h-6 w-36" />
        <div className="surface grid grid-cols-3 gap-2 rounded-3xl p-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-20 rounded-2xl" />
          ))}
        </div>
        <Skeleton className="h-48 rounded-3xl" />
      </div>
      <div className="flex flex-col gap-3">
        <Skeleton className="h-6 w-52" />
        <Skeleton className="aspect-video rounded-3xl" />
      </div>
    </SkeletonGroup>
  );
}
