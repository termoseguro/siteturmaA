import { SkeletonGroup } from "@/components/ui/skeleton";
import {
  CardListSkeleton,
  ListSkeleton,
  PageHeaderSkeleton,
  SectionTitleSkeleton,
} from "@/components/ui/skeletons";

/** Esqueleto das reuniões: próximas (cartões com data) e o histórico em lista. */
export default function Loading() {
  return (
    <SkeletonGroup label="Carregando reuniões…" className="flex flex-col gap-7">
      <PageHeaderSkeleton titleWidth="w-40" />
      <div className="flex flex-col gap-3">
        <SectionTitleSkeleton className="w-28" />
        <CardListSkeleton count={2} media="date" />
      </div>
      <div className="flex flex-col gap-3">
        <SectionTitleSkeleton />
        <ListSkeleton rows={3} trailing />
      </div>
    </SkeletonGroup>
  );
}
