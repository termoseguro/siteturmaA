import { Skeleton, SkeletonGroup } from "@/components/ui/skeleton";
import {
  BackLinkSkeleton,
  ListSkeleton,
  PostSkeleton,
} from "@/components/ui/skeletons";

/** Esqueleto de um post: voltar, o post inteiro e os comentários. */
export default function Loading() {
  return (
    <SkeletonGroup label="Carregando o post…" className="flex flex-col gap-5">
      <BackLinkSkeleton />
      <PostSkeleton lines={4} />
      <div className="flex flex-col gap-4">
        <Skeleton className="h-6 w-32" />
        <ListSkeleton rows={3} leading="circle" />
        <Skeleton className="h-11 w-full rounded-xl" />
      </div>
    </SkeletonGroup>
  );
}
