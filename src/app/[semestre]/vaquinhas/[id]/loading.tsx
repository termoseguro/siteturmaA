import { Skeleton, SkeletonGroup } from "@/components/ui/skeleton";
import { DetailSkeleton, PanelSkeleton } from "@/components/ui/skeletons";

/** Esqueleto da vaquinha: título, valor, prestação de contas e o Pix. */
export default function Loading() {
  return (
    <SkeletonGroup label="Carregando a vaquinha…">
      <DetailSkeleton badges={1} highlight paragraph={2}>
        <div className="surface squircle flex flex-col gap-4 rounded-3xl p-5">
          <Skeleton className="h-6 w-48" />
          <div className="grid grid-cols-3 gap-2">
            {Array.from({ length: 3 }, (_, i) => (
              <Skeleton key={i} className="h-16 rounded-2xl" />
            ))}
          </div>
          <Skeleton className="h-2 w-full rounded-full" />
          <Skeleton className="h-4 w-56" />
        </div>
        <PanelSkeleton lines={2} />
      </DetailSkeleton>
    </SkeletonGroup>
  );
}
