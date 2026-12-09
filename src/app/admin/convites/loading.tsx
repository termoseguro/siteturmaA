import { Skeleton, SkeletonGroup } from "@/components/ui/skeleton";

/** Esqueleto da página de convites: formulário e códigos gerados. */
export default function Loading() {
  return (
    <SkeletonGroup label="Carregando convites…" className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-7 w-36" />
        <Skeleton className="h-4 w-96 max-w-full" />
      </div>
      <div className="bg-card flex flex-col gap-4 rounded-xl border p-5">
        <Skeleton className="h-5 w-32" />
        <div className="grid gap-3 sm:grid-cols-3">
          {Array.from({ length: 3 }, (_, i) => (
            <div key={i} className="flex flex-col gap-1.5">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-10" />
            </div>
          ))}
        </div>
        <Skeleton className="h-10" />
      </div>
      {Array.from({ length: 3 }, (_, i) => (
        <div key={i} className="bg-card flex items-center justify-between rounded-xl border px-5 py-4">
          <div className="flex flex-col gap-2">
            <Skeleton className="h-6 w-36" />
            <Skeleton className="h-3 w-48" />
          </div>
          <Skeleton className="h-8 w-20" />
        </div>
      ))}
    </SkeletonGroup>
  );
}
