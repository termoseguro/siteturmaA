import { SkeletonGroup } from "@/components/ui/skeleton";
import { CardListSkeleton, PageHeaderSkeleton } from "@/components/ui/skeletons";

/** Esqueleto das vaquinhas: título e os cartões com barra de meta. */
export default function Loading() {
  return (
    <SkeletonGroup label="Carregando vaquinhas…" className="flex flex-col gap-6">
      <PageHeaderSkeleton titleWidth="w-40" />
      <CardListSkeleton count={3} media="icon" progress />
    </SkeletonGroup>
  );
}
