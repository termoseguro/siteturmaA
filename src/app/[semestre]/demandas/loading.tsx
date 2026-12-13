import { Skeleton, SkeletonGroup } from "@/components/ui/skeleton";
import {
  PageHeaderSkeleton,
  PanelSkeleton,
  SegmentedSkeleton,
} from "@/components/ui/skeletons";

/** Esqueleto das demandas: contadores, proposta, filtro e os cartões com etapas. */
export default function Loading() {
  return (
    <SkeletonGroup label="Carregando demandas…" className="flex flex-col gap-6">
      <PageHeaderSkeleton titleWidth="w-44" />
      <div className="grid grid-cols-3 gap-2">
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} className="h-[4.5rem] rounded-2xl" />
        ))}
      </div>
      <Skeleton className="h-14 w-full rounded-2xl" />
      <SegmentedSkeleton segments={3} />
      <div className="flex flex-col gap-3">
        {Array.from({ length: 3 }, (_, i) => (
          <PanelSkeleton key={i} lines={2} className="gap-3 p-4" />
        ))}
      </div>
    </SkeletonGroup>
  );
}
