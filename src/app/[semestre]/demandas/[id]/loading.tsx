import { Skeleton, SkeletonGroup } from "@/components/ui/skeleton";
import { DetailSkeleton, PanelSkeleton } from "@/components/ui/skeletons";

/** Esqueleto da demanda: selos, título, etapas, apoio e histórico. */
export default function Loading() {
  return (
    <SkeletonGroup label="Carregando a demanda…">
      <DetailSkeleton badges={2} paragraph={3}>
        <Skeleton className="h-20 w-full rounded-2xl" />
        <Skeleton className="h-11 w-32 rounded-xl" />
        <PanelSkeleton lines={3} />
      </DetailSkeleton>
    </SkeletonGroup>
  );
}
