import { Skeleton, SkeletonGroup } from "@/components/ui/skeleton";
import { FeedSkeleton, SegmentedSkeleton } from "@/components/ui/skeletons";

/** Esqueleto do mural: abas da turma, caixa de post e o feed. */
export default function Loading() {
  return (
    <SkeletonGroup label="Carregando o mural…" className="flex flex-col gap-5">
      <SegmentedSkeleton segments={2} />
      <div className="surface squircle flex items-center gap-3 rounded-3xl p-4">
        <Skeleton className="size-10 shrink-0 rounded-full" />
        <Skeleton className="h-5 flex-1" />
      </div>
      <FeedSkeleton count={3} />
    </SkeletonGroup>
  );
}
