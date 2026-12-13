import { SkeletonGroup } from "@/components/ui/skeleton";
import { CardListSkeleton, PageHeaderSkeleton } from "@/components/ui/skeletons";

/** Esqueleto das compras coletivas: título, botão e os lotes. */
export default function Loading() {
  return (
    <SkeletonGroup label="Carregando compras coletivas…" className="flex flex-col gap-6">
      <PageHeaderSkeleton titleWidth="w-64" action />
      <CardListSkeleton count={3} media="thumb" progress />
    </SkeletonGroup>
  );
}
