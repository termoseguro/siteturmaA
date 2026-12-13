import { Skeleton, SkeletonGroup } from "@/components/ui/skeleton";
import { PageHeaderSkeleton, TextLinesSkeleton } from "@/components/ui/skeletons";

/** Esqueleto do clube de benefícios: cartões de parceiro com logo, desconto e texto. */
export default function Loading() {
  return (
    <SkeletonGroup label="Carregando benefícios…" className="flex flex-col gap-6">
      <PageHeaderSkeleton titleWidth="w-60" />
      <div className="flex flex-col gap-3">
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className="squircle bg-card shadow-card flex flex-col gap-3 rounded-3xl border p-4">
            <div className="flex items-center gap-3">
              <Skeleton className="size-14 shrink-0 rounded-2xl" />
              <div className="flex flex-1 flex-col gap-1.5">
                <Skeleton className="h-5 w-40" />
                <Skeleton className="h-3 w-20" />
              </div>
            </div>
            <Skeleton className="h-6 w-3/4" />
            <TextLinesSkeleton lines={2} />
          </div>
        ))}
      </div>
    </SkeletonGroup>
  );
}
