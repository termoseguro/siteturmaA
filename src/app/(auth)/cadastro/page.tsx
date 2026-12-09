import type { Metadata } from "next";

import { ComingSoon } from "@/components/common/coming-soon";

export const metadata: Metadata = { title: "Cadastro" };

export default function CadastroPage() {
  return (
    <main className="mx-auto w-full max-w-md flex-1 p-6">
      <ComingSoon title="Complete seu cadastro" module="módulo 2" />
    </main>
  );
}
