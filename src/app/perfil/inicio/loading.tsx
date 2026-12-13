import { Skeleton, SkeletonGroup } from "@/components/ui/skeleton";
import { ListSkeleton } from "@/components/ui/skeletons";

/** Esqueleto do personalizar início: título, explicação e a lista de blocos. */
export default function Loading() {
  return (
    <SkeletonGroup label="Carregando…" className="mx-auto flex w-full max-w-lg flex-1 flex-col px-5 pt-[max(0.75rem,env(safe-area-inset-top))]">
      <Skeleton className="h-6 w-20" />
      <Skeleton className="mt-3 h-9 w-64 max-w-full" />
      <Skeleton className="mt-2 mb-6 h-4 w-72 max-w-full" />
      <ListSkeleton rows={6} leading="square" trailing />
    </SkeletonGroup>
  );
}
