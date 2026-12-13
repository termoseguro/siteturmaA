import { Skeleton, SkeletonGroup } from "@/components/ui/skeleton";
import { ListSkeleton, PanelSkeleton } from "@/components/ui/skeletons";

/** Esqueleto do perfil: voltar/editar, foto grande, nome, cartões e listas. */
export default function Loading() {
  return (
    <SkeletonGroup label="Carregando seu perfil…" className="mx-auto flex w-full max-w-md flex-1 flex-col gap-7 px-5 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))]">
      <div className="flex items-center justify-between">
        <Skeleton className="h-6 w-20" />
        <Skeleton className="h-6 w-16" />
      </div>
      <div className="flex flex-col items-center gap-4">
        <Skeleton className="size-32 rounded-full" />
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-4 w-40" />
      </div>
      <PanelSkeleton lines={2} className="rounded-2xl" />
      {[3, 3].map((rows, i) => (
        <div key={i} className="flex flex-col gap-2">
          <Skeleton className="mx-4 h-4 w-24" />
          <ListSkeleton rows={rows} leading="square" trailing />
        </div>
      ))}
    </SkeletonGroup>
  );
}
