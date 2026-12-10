import type { Metadata } from "next";

import { PageHeader } from "@/components/brand/page-header";
import { PageTransition } from "@/components/brand/page-transition";
import { ClassifiedForm } from "@/components/classifieds/classified-form";
import { getCurrentProfile } from "@/lib/auth/guards";

export const metadata: Metadata = { title: "Novo anúncio" };

export default async function NovoAnuncioPage({ params, searchParams }: PageProps<"/[semestre]/classificados/novo">) {
  const { semestre } = await params;
  const sp = await searchParams;
  const profile = (await getCurrentProfile())!;
  const category = sp.categoria === "carona" || sp.categoria === "achados" ? sp.categoria : "venda";

  return (
    <PageTransition>
      <div className="flex flex-col gap-6">
        <PageHeader title="Novo anúncio" description="Leva um minuto. Os colegas te chamam no WhatsApp." />
        <ClassifiedForm
          userId={profile.id}
          initial={{ category, title: "", body: "", price: "", currency: "BRL" }}
          doneHref={`/${semestre}/classificados/:id`}
        />
      </div>
    </PageTransition>
  );
}
