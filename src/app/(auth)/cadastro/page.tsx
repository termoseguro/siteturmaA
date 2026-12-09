import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getCurrentProfile } from "@/lib/auth/guards";
import { getActiveSemester } from "@/lib/semesters";
import { createClient } from "@/lib/supabase/server";
import { RegistrationForm } from "./registration-form";

export const metadata: Metadata = { title: "Cadastro" };

export default async function CadastroPage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.consent_at) redirect(profile.status === "approved" ? "/" : "/aguardando");

  const supabase = await createClient();
  const [semester, { data: auth }] = await Promise.all([getActiveSemester(), supabase.auth.getUser()]);
  const { data: groups } = semester
    ? await supabase
        .from("practical_groups")
        .select("id, name")
        .eq("semester_id", semester.id)
        .order("sort_order")
    : { data: [] };

  const googleAvatar = auth.user?.user_metadata?.avatar_url;

  return (
    <main className="mx-auto w-full max-w-md flex-1 p-4 pb-10">
      <Card>
        <CardHeader>
          <CardTitle className="text-xl">Complete seu cadastro</CardTitle>
          <CardDescription>
            {semester ? `${semester.label}. ` : ""}Leva 1 minuto. O delegado confere antes de liberar o acesso.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <RegistrationForm
            userId={profile.id}
            defaultName={profile.full_name}
            googleAvatarUrl={typeof googleAvatar === "string" ? googleAvatar : null}
            groups={groups ?? []}
          />
        </CardContent>
      </Card>
    </main>
  );
}
