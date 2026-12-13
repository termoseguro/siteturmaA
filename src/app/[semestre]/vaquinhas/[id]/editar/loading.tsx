import { SkeletonGroup } from "@/components/ui/skeleton";
import { FormSkeleton, PageHeaderSkeleton } from "@/components/ui/skeletons";

/** Esqueleto da edição da vaquinha. */
export default function Loading() {
  return (
    <SkeletonGroup label="Carregando o formulário…" className="flex flex-col gap-6">
      <PageHeaderSkeleton titleWidth="w-52" description={false} />
      <FormSkeleton fields={6} />
    </SkeletonGroup>
  );
}
