import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";

import { PageHeader } from "@/components/brand/page-header";
import { PageTransition } from "@/components/brand/page-transition";
import { FundForm } from "@/components/funds/fund-form";
import { requireStaff } from "@/lib/auth/guards";
import type { Currency } from "@/lib/funds";
import { deadlineInput } from "@/lib/group-buys";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Editar vaquinha" };

const num = (v: number | null) => (v === null ? "" : String(v).replace(".", ","));

export default async function EditarVaquinhaPage({ params }: PageProps<"/[semestre]/vaquinhas/[id]/editar">) {
  const { semestre, id } = await params;
  await requireStaff();
  if (!z.uuid().safeParse(id).success) notFound();
  const supabase = await createClient();
  const { data: f } = await supabase.from("funds").select("*").eq("id", id).maybeSingle();
  if (!f) notFound();
  return (
    <PageTransition>
      <div className="flex flex-col gap-6">
        <PageHeader title="Editar vaquinha" description="Troca de chave Pix ou de valor fica registrada no histórico, visível para a turma." />
        <FundForm
          initial={{
            id: f.id,
            title: f.title,
            description: f.description ?? "",
            amountPerPerson: num(f.amount_per_person),
            currency: f.currency as Currency,
            goal: num(f.goal),
            pixKey: f.pix_key ?? "",
            pixName: f.pix_name ?? "",
            pixCity: f.pix_city ?? "",
            otherPayment: f.other_payment ?? "",
            deadline: deadlineInput(f.deadline),
            uniqueCents: f.unique_cents,
          }}
          doneHref={`/${semestre}/vaquinhas/:id`}
        />
      </div>
    </PageTransition>
  );
}
