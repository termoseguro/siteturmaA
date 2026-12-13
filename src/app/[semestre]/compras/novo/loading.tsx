import { SkeletonGroup } from "@/components/ui/skeleton";
import { FormSkeleton, PageHeaderSkeleton } from "@/components/ui/skeletons";

/** Esqueleto do formulário de novo lote. */
export default function Loading() {
  return (
    <SkeletonGroup label="Carregando o formulário…" className="flex flex-col gap-6">
      <PageHeaderSkeleton titleWidth="w-56" />
      <FormSkeleton fields={6} />
    </SkeletonGroup>
  );
}
