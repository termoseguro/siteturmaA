import type { Metadata } from "next";

import { PageHeader } from "@/components/brand/page-header";
import { PageTransition } from "@/components/brand/page-transition";
import { LotForm } from "@/components/group-buys/lot-form";
import { getCurrentProfile } from "@/lib/auth/guards";

export const metadata: Metadata = { title: "Organizar compra" };

export default async function NovoLotePage({ params }: PageProps<"/[semestre]/compras/novo">) {
  const { semestre } = await params;
  const me = (await getCurrentProfile())!;
  return (
    <PageTransition>
      <div className="flex flex-col gap-6">
        <PageHeader title="Organizar compra" description="Você organiza, a turma entra com tamanho e quantidade." />
        <LotForm
          userId={me.id}
          initial={{ title: "", description: "", unitPrice: "", minQuantity: "", deadline: "", options: [], pickupInfo: "", paymentInfo: "" }}
          doneHref={`/${semestre}/compras/:id`}
        />
      </div>
    </PageTransition>
  );
}
