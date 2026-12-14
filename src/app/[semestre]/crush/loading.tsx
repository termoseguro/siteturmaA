import { Skeleton, SkeletonGroup } from "@/components/ui/skeleton";
import { PageHeaderSkeleton, SectionTitleSkeleton } from "@/components/ui/skeletons";

/** Esqueleto do crush secreto: herói das cutucadas, filtros e a grade de cartões com foto. */
export default function Loading() {
  return (
    <SkeletonGroup label="Carregando…" className="flex flex-col gap-6">
      <PageHeaderSkeleton titleWidth="w-48" />
      <Skeleton className="h-36 w-full rounded-3xl" />
      <div className="flex flex-col gap-3">
        <SectionTitleSkeleton className="w-56" />
        <Skeleton className="h-11 w-full rounded-xl" />
        <div className="flex gap-2">
          <Skeleton className="h-9 w-36 rounded-full" />
          <Skeleton className="h-9 w-36 rounded-full" />
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="squircle bg-card shadow-card flex flex-col overflow-hidden rounded-3xl border">
              <Skeleton className="aspect-[4/5] w-full rounded-none" />
              <div className="flex flex-col gap-2 p-3">
                <Skeleton className="h-3 w-24" />
                <Skeleton className="h-11 w-full rounded-xl" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </SkeletonGroup>
  );
}
