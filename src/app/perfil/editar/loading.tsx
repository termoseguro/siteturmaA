import { Skeleton, SkeletonGroup } from "@/components/ui/skeleton";
import { FormSkeleton } from "@/components/ui/skeletons";

/** Esqueleto da edição de perfil: voltar, título, foto e campos. */
export default function Loading() {
  return (
    <SkeletonGroup label="Carregando o formulário…" className="mx-auto flex w-full max-w-lg flex-1 flex-col px-5 pt-[max(0.75rem,env(safe-area-inset-top))]">
      <Skeleton className="h-6 w-20" />
      <Skeleton className="mt-3 mb-5 h-9 w-52" />
      <div className="mb-6 flex items-center gap-4">
        <Skeleton className="size-20 shrink-0 rounded-full" />
        <Skeleton className="h-11 w-36 rounded-xl" />
      </div>
      <FormSkeleton fields={6} />
    </SkeletonGroup>
  );
}
