import { SkeletonGroup } from "@/components/ui/skeleton";
import { DetailSkeleton, PanelSkeleton } from "@/components/ui/skeletons";

/** Esqueleto do lote: título, preço, prazos/entrega e o formulário de pedido. */
export default function Loading() {
  return (
    <SkeletonGroup label="Carregando o lote…">
      <DetailSkeleton badges={1} highlight paragraph={2}>
        <PanelSkeleton lines={3} title={false} className="rounded-2xl p-4" />
        <PanelSkeleton lines={2} />
      </DetailSkeleton>
    </SkeletonGroup>
  );
}
