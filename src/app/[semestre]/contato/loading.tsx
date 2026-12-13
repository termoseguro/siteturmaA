import { Skeleton, SkeletonGroup } from "@/components/ui/skeleton";
import {
  FormSkeleton,
  ListSkeleton,
  PageHeaderSkeleton,
} from "@/components/ui/skeletons";

/** Esqueleto do contato: representação em lista e o formulário de mensagem. */
export default function Loading() {
  return (
    <SkeletonGroup label="Carregando contato…" className="flex flex-col gap-8">
      <PageHeaderSkeleton titleWidth="w-36" />
      <ListSkeleton rows={2} leading="circle" />
      <div className="surface squircle flex flex-col gap-4 rounded-3xl p-5">
        <Skeleton className="h-6 w-44" />
        <FormSkeleton fields={2} />
      </div>
    </SkeletonGroup>
  );
}
