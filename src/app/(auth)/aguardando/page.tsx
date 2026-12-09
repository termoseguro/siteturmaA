import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Hourglass } from "lucide-react";

import { EmptyState } from "@/components/common/empty-state";
import { SubmitButton } from "@/components/forms/submit-button";
import { getCurrentProfile } from "@/lib/auth/guards";
import { signOut } from "@/server/actions/auth";

export const metadata: Metadata = { title: "Cadastro em análise" };

export default async function AguardandoPage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (!profile.consent_at) redirect("/cadastro");
  if (profile.status === "approved") redirect("/");

  const rejected = profile.status === "rejected" || profile.status === "blocked";

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-4 p-6">
      <EmptyState
        icon={<Hourglass />}
        title={rejected ? "Cadastro não aprovado" : "Cadastro em análise"}
        description={
          rejected
            ? "Fale com o delegado da turma se achar que foi um engano."
            : "O delegado vai conferir seus dados. Assim que aprovar, é só voltar aqui."
        }
      />
      <form action={signOut}>
        <SubmitButton variant="ghost" size="sm">
          Sair
        </SubmitButton>
      </form>
    </main>
  );
}
