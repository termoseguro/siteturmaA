import { SkeletonGroup } from "@/components/ui/skeleton";
import {
  ChipsSkeleton,
  PageHeaderSkeleton,
  TileGridSkeleton,
} from "@/components/ui/skeletons";

/** Esqueleto dos classificados: título, botão, chips de categoria e a grade. */
export default function Loading() {
  return (
    <SkeletonGroup label="Carregando classificados…" className="flex flex-col gap-7">
      <PageHeaderSkeleton titleWidth="w-52" action />
      <ChipsSkeleton count={5} className="-mt-2" />
      <TileGridSkeleton count={6} />
    </SkeletonGroup>
  );
}
