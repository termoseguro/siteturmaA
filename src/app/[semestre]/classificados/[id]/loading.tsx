import { Skeleton, SkeletonGroup } from "@/components/ui/skeleton";
import { DetailSkeleton } from "@/components/ui/skeletons";

/** Esqueleto do anúncio: foto, categoria, título, preço, autor e o botão de contato. */
export default function Loading() {
  return (
    <SkeletonGroup label="Carregando o anúncio…">
      <DetailSkeleton media="photo" badges={1} highlight meta={false} paragraph={3}>
        <div className="flex items-center gap-3">
          <Skeleton className="size-10 shrink-0 rounded-full" />
          <div className="flex flex-1 flex-col gap-1.5">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-3 w-48" />
          </div>
        </div>
        <Skeleton className="h-12 w-full rounded-2xl" />
      </DetailSkeleton>
    </SkeletonGroup>
  );
}
