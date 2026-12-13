import { Skeleton, SkeletonGroup } from "@/components/ui/skeleton";

/** Esqueleto da tela de faltas: título, painel de lançamento, barras por matéria. */
export default function Loading() {
  return (
    <SkeletonGroup label="Carregando suas faltas…" className="flex flex-col gap-7">
      <div className="flex flex-col gap-2 pt-1">
        <Skeleton className="h-9 w-32" />
        <Skeleton className="h-4 w-52" />
      </div>
      <div className="surface flex flex-col gap-4 rounded-2xl p-4">
        <div className="flex items-center justify-between gap-3">
          <Skeleton className="h-6 w-32" />
          <Skeleton className="h-11 w-40 rounded-full" />
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          <Skeleton className="h-14 rounded-xl" />
          <Skeleton className="h-14 rounded-xl" />
        </div>
        <Skeleton className="h-11 rounded-xl" />
      </div>
      <div className="flex flex-col gap-3">
        <Skeleton className="h-6 w-36" />
        <div className="surface flex flex-col rounded-2xl">
          {[62, 48, 74, 55].map((w, i) => (
            <div key={i} className="flex items-start gap-3 px-4 py-3.5">
              <Skeleton className="size-10 shrink-0 rounded-xl" />
              <div className="flex flex-1 flex-col gap-2">
                <Skeleton className="h-4" style={{ width: `${w}%` }} />
                <Skeleton className="h-2 rounded-full" />
                <Skeleton className="h-3 w-28" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </SkeletonGroup>
  );
}
