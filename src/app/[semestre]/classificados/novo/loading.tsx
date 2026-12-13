import { SkeletonGroup } from "@/components/ui/skeleton";
import { FormSkeleton, PageHeaderSkeleton } from "@/components/ui/skeletons";

/** Esqueleto do formulário de novo anúncio. */
export default function Loading() {
  return (
    <SkeletonGroup label="Carregando o formulário…" className="flex flex-col gap-6">
      <PageHeaderSkeleton titleWidth="w-48" />
      <FormSkeleton fields={5} />
    </SkeletonGroup>
  );
}
