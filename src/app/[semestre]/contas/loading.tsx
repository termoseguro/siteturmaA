import { Skeleton, SkeletonGroup } from "@/components/ui/skeleton";
import { CardListSkeleton, PageHeaderSkeleton } from "@/components/ui/skeletons";

/** Esqueleto da prestação de contas: título, cartão do saldo e a lista de movimentações. */
export default function Loading() {
  return (
    <SkeletonGroup label="Carregando prestação de contas…" className="flex flex-col gap-6">
      <PageHeaderSkeleton titleWidth="w-56" />
      <Skeleton className="h-52 w-full rounded-3xl" />
      <CardListSkeleton count={4} media="icon" />
    </SkeletonGroup>
  );
}
