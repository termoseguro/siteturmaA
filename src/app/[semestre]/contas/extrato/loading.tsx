import { Skeleton, SkeletonGroup } from "@/components/ui/skeleton";
import { CardListSkeleton, PageHeaderSkeleton } from "@/components/ui/skeletons";

/** Esqueleto da conferência do extrato: título, caixa de envio e linhas. */
export default function Loading() {
  return (
    <SkeletonGroup label="Carregando extrato…" className="flex flex-col gap-6">
      <PageHeaderSkeleton titleWidth="w-48" />
      <Skeleton className="h-44 w-full rounded-3xl" />
      <CardListSkeleton count={4} media="icon" />
    </SkeletonGroup>
  );
}
