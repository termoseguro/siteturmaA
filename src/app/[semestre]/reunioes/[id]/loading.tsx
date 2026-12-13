import { SkeletonGroup } from "@/components/ui/skeleton";
import {
  DetailSkeleton,
  ListSkeleton,
  PanelSkeleton,
  SectionTitleSkeleton,
} from "@/components/ui/skeletons";

/** Esqueleto da reunião: tipo, título, quando/onde, ata e pauta. */
export default function Loading() {
  return (
    <SkeletonGroup label="Carregando a reunião…">
      <DetailSkeleton badges={1} paragraph={2} className="gap-7">
        <PanelSkeleton lines={4} />
        <div className="flex flex-col gap-3">
          <SectionTitleSkeleton className="w-24" />
          <ListSkeleton rows={3} leading="none" trailing />
        </div>
      </DetailSkeleton>
    </SkeletonGroup>
  );
}
