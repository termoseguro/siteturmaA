import { SkeletonGroup } from "@/components/ui/skeleton";
import { FormSkeleton, PageHeaderSkeleton } from "@/components/ui/skeletons";

/** Esqueleto da edição do lote. */
export default function Loading() {
  return (
    <SkeletonGroup label="Carregando o formulário…" className="flex flex-col gap-6">
      <PageHeaderSkeleton titleWidth="w-40" description={false} />
      <FormSkeleton fields={6} />
    </SkeletonGroup>
  );
}
