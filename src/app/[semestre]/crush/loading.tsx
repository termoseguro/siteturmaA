import { Skeleton, SkeletonGroup } from "@/components/ui/skeleton";
import { PageHeaderSkeleton, SectionTitleSkeleton } from "@/components/ui/skeletons";

/** Esqueleto do crush secreto: aviso, pessoas (avatar + nome + botão) e preferências. */
export default function Loading() {
  return (
    <SkeletonGroup label="Carregando…" className="flex flex-col gap-6">
      <PageHeaderSkeleton titleWidth="w-48" />
      <Skeleton className="h-14 w-full rounded-2xl" />
      <div className="flex flex-col gap-3">
        <SectionTitleSkeleton className="w-56" />
        <div className="flex flex-col gap-2">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="squircle bg-card shadow-card flex items-center gap-3 rounded-3xl border p-3">
              <Skeleton className="size-12 shrink-0 rounded-full" />
              <div className="flex flex-1 flex-col gap-1.5">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-3 w-20" />
              </div>
              <Skeleton className="h-9 w-24 rounded-lg" />
            </div>
          ))}
        </div>
      </div>
    </SkeletonGroup>
  );
}
