import { Skeleton, SkeletonGroup } from "@/components/ui/skeleton";

/** Esqueleto da IA da turma: situação, teste e perguntas frequentes. */
export default function Loading() {
  return (
    <SkeletonGroup label="Carregando a IA da turma…" className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-4 w-[28rem] max-w-full" />
      </div>
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex flex-col gap-3">
          <Skeleton className="h-6 w-44" />
          <div className="surface flex flex-col gap-4 rounded-2xl p-5">
            <Skeleton className="h-5 w-64" />
            <Skeleton className="h-11" />
          </div>
        </div>
      ))}
    </SkeletonGroup>
  );
}
