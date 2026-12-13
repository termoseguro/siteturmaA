import type { Metadata } from "next";

import { FeeEditor } from "@/components/fronteira/admin/fee-editor";
import { toFeePreset } from "@/lib/fronteira/fees";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Valores da faculdade" };

export default async function AdminValoresPage() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("fee_presets")
    .select("id, label, amount, currency, note")
    .order("sort_order")
    .order("created_at");

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold tracking-[-0.02em]">Valores da faculdade</h1>
        <p className="text-muted-foreground text-sm text-pretty">
          Mensalidade, provas e outras taxas. Viram botões na calculadora da tela Câmbio e ponte: o aluno toca e vê o
          valor convertido pelo câmbio do dia.
        </p>
      </header>
      <FeeEditor presets={(data ?? []).map(toFeePreset)} />
    </div>
  );
}
