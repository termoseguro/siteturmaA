import { Skeleton, SkeletonGroup } from "@/components/ui/skeleton";

/** Esqueleto de Ponte ao vivo: título e o player. */
export default function Loading() {
  return (
    <SkeletonGroup label="Carregando a câmera…" className="flex flex-col gap-6">
      <div className="flex flex-col gap-2 pt-1">
        <Skeleton className="h-9 w-48" />
        <Skeleton className="h-4 w-64" />
      </div>
      <Skeleton className="aspect-video rounded-3xl" />
      <Skeleton className="h-16 rounded-2xl" />
    </SkeletonGroup>
  );
}
