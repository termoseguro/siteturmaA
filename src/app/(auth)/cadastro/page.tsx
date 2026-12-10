import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { Stamp } from "@/components/brand/stamp";
import { getCurrentProfile } from "@/lib/auth/guards";
import { getActiveSemester } from "@/lib/semesters";
import { createClient } from "@/lib/supabase/server";
import { RegistrationForm } from "./registration-form";

export const metadata: Metadata = { title: "Sua página no álbum" };

export default async function CadastroPage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.consent_at) redirect(profile.status === "approved" ? "/" : "/aguardando");

  const supabase = await createClient();
  const [semester, { data: auth }] = await Promise.all([getActiveSemester(), supabase.auth.getUser()]);

  const googleAvatar = auth.user?.user_metadata?.avatar_url;
  const firstName = profile.full_name?.trim().split(/\s+/)[0];

  return (
    <main className="mx-auto w-full max-w-lg flex-1 px-5 pt-[max(1.5rem,env(safe-area-inset-top))]">
      <header className="flex flex-col gap-3 pb-2">
        <Stamp tilt="left">{semester ? `Anuário · ${semester.label}` : "Anuário da turma"}</Stamp>
        <h1 className="font-display text-4xl leading-[1.05] text-balance">
          {firstName ? `${firstName}, monte sua página no álbum` : "Monte sua página no álbum"}
        </h1>
        <p className="text-muted-foreground text-pretty">
          São 5 partes rapidinhas. Depois o delegado confere e cola sua página no álbum da turma.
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
