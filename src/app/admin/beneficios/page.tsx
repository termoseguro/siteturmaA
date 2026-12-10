import type { Metadata } from "next";

import { PartnerAdminList, type PartnerRow } from "@/components/partners/partner-admin";
import { requireStaff } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Clube de benefícios" };

export default async function AdminBeneficiosPage() {
  const staff = await requireStaff();
  const supabase = await createClient();
  const { data } = await supabase
    .from("partners")
    .select("id, name, category, discount, description, how_to_use, coupon_code, address, url, instagram, valid_until, is_active, logo_path")
    .order("sort_order")
    .order("name");
  const partners: PartnerRow[] = (data ?? []).map(({ logo_path, ...p }) => ({
    ...p,
    logoUrl: logo_path ? supabase.storage.from("partners").getPublicUrl(logo_path).data.publicUrl : null,
  }));

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold tracking-[-0.02em]">Clube de benefícios</h1>
        <p className="text-muted-foreground text-sm text-pretty">
          Parceiros com desconto para a turma. Só alunos aprovados veem a lista e os cupons.
        </p>
      </header>
      <PartnerAdminList userId={staff.id} partners={partners} />
    </div>
  );
}
