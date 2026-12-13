import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { getCurrentProfile } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { RegistrationForm } from "./registration-form";

export const metadata: Metadata = { title: "Criar perfil" };

export default async function CadastroPage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role === "teacher") redirect("/professor");
  if (profile.consent_at) redirect(profile.status === "approved" ? "/" : "/aguardando");

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();

  const googleAvatar = auth.user?.user_metadata?.avatar_url;
  const firstName = profile.full_name?.trim().split(/\s+/)[0];

  return (
    <main className="mx-auto w-full max-w-lg flex-1 px-5 pt-[max(1.5rem,env(safe-area-inset-top))]">
      <header className="flex flex-col gap-2 pb-2">
        <h1 className="text-[2rem] leading-[1.1] font-extrabold tracking-[-0.03em] text-balance">
          {firstName ? `Oi, ${firstName}! Vamos criar seu perfil` : "Vamos criar seu perfil"}
        </h1>
        <p className="text-muted-foreground text-[0.95rem] text-pretty">
          São 5 partes rápidas. Depois a representação confere e libera seu acesso.
        </p>
      </header>

      <RegistrationForm
        userId={profile.id}
        defaultName={profile.full_name}
        googleAvatarUrl={typeof googleAvatar === "string" ? googleAvatar : null}
      />
    </main>
  );
}
