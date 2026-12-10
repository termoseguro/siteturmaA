import { Skeleton, SkeletonGroup } from "@/components/ui/skeleton";

/** Esqueleto dos horários: título, agora/próxima, abas dos dias e aulas. */
export default function Loading() {
  return (
    <SkeletonGroup label="Carregando os horários…" className="flex flex-col gap-6">
      <div className="flex flex-col gap-2 pt-1">
        <Skeleton className="h-9 w-40" />
        <Skeleton className="h-4 w-56" />
      </div>
      <Skeleton className="h-[7.25rem] rounded-2xl" />
      <div className="grid grid-cols-5 gap-1.5">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-14 rounded-xl" />
        ))}
      </div>
      <div className="surface flex flex-col rounded-2xl">
        {[64, 52, 70].map((w, i) => (
          <div key={i} className="flex items-start gap-3 px-3 py-3">
            <Skeleton className="h-11 w-15 shrink-0 rounded-xl" />
            <div className="flex flex-1 flex-col gap-1.5 pt-1">
              <Skeleton className="h-4" style={{ width: `${w}%` }} />
              <Skeleton className="h-3 w-32" />
            </div>
          </div>
        ))}
      </div>
    </SkeletonGroup>
  );
}
