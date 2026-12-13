import { Skeleton, SkeletonGroup } from "@/components/ui/skeleton";
import {
  ChipsSkeleton,
  ListSkeleton,
  PageHeaderSkeleton,
  SectionTitleSkeleton,
} from "@/components/ui/skeletons";

/** Esqueleto dos materiais: compartilhar, busca, chips de matéria e listas por matéria. */
export default function Loading() {
  return (
    <SkeletonGroup label="Carregando materiais…" className="flex flex-col gap-6">
      <PageHeaderSkeleton titleWidth="w-40" />
      <Skeleton className="h-14 w-full rounded-2xl" />
      <Skeleton className="h-11 w-full rounded-xl" />
      <ChipsSkeleton count={4} className="-mt-2" />
      {[3, 2].map((rows, i) => (
        <div key={i} className="flex flex-col gap-3">
          <SectionTitleSkeleton />
          <ListSkeleton rows={rows} />
        </div>
      ))}
    </SkeletonGroup>
  );
}
