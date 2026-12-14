import type { Metadata } from "next";

import { PageHeader } from "@/components/brand/page-header";
import { PageTransition } from "@/components/brand/page-transition";
import { FundForm } from "@/components/funds/fund-form";
import { requireStaff } from "@/lib/auth/guards";

export const metadata: Metadata = { title: "Abrir vaquinha" };

export default async function NovaVaquinhaPage({ params }: PageProps<"/[semestre]/vaquinhas/nova">) {
  const { semestre } = await params;
  await requireStaff();
  return (
    <PageTransition>
      <div className="flex flex-col gap-6">
        <PageHeader title="Abrir vaquinha" description="A turma paga direto para a chave Pix e avisa aqui. Você confere e marca como pago." />
        <FundForm
          initial={{ title: "", description: "", amountPerPerson: "", currency: "BRL", goal: "", pixKey: "", pixName: "", pixCity: "Foz do Iguaçu", otherPayment: "", deadline: "", uniqueCents: true }}
          doneHref={`/${semestre}/vaquinhas/:id`}
        />
      </div>
    </PageTransition>
  );
}
