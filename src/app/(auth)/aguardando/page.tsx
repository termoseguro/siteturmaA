import type { Metadata } from "next";
import { Hourglass } from "lucide-react";

import { EmptyState } from "@/components/common/empty-state";

export const metadata: Metadata = { title: "Cadastro em análise" };

export default function AguardandoPage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 items-center p-6">
      <EmptyState
        icon={<Hourglass />}
        title="Cadastro em análise"
        description="O delegado vai conferir seus dados. Você recebe acesso assim que for aprovado."
      />
    </main>
  );
}
