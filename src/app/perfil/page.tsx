import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { SubmitButton } from "@/components/forms/submit-button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireStudent } from "@/lib/auth/guards";
import { formatPhoneBR } from "@/lib/phone";
import { signedAvatarUrls } from "@/lib/storage";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/server/actions/auth";

export const metadata: Metadata = { title: "Meu perfil" };

export default async function PerfilPage() {
  const profile = await requireStudent();
  const supabase = await createClient();
  const { data: priv } = await supabase
    .from("student_private")
    .select("phone_e164, email, birth_date")
    .eq("student_id", profile.id)
    .maybeSingle();
  const urls = await signedAvatarUrls([profile.avatar_path]);
  const avatar = profile.avatar_path ? urls[profile.avatar_path] : undefined;

  return (
    <main className="mx-auto w-full max-w-md flex-1 p-4">
      <Link href="/" className="text-muted-foreground mb-4 inline-flex items-center gap-1 text-sm">
        <ArrowLeft className="size-4" aria-hidden /> Voltar
      </Link>
      <Card>
        <CardHeader className="flex-row items-center gap-4">
          <div className="bg-muted size-16 overflow-hidden rounded-full border">
            {/* eslint-disable-next-line @next/next/no-img-element -- URL assinada temporária */}
            {avatar ? <img src={avatar} alt="" className="size-full object-cover" /> : null}
          </div>
          <div className="flex flex-col gap-1">
            <CardTitle>{profile.full_name}</CardTitle>
            <div className="flex gap-1">
              {profile.role !== "student" ? <Badge>{profile.role === "delegate" ? "Delegado" : "Admin"}</Badge> : null}
              {profile.hide_contact ? <Badge variant="secondary">Contato oculto</Badge> : null}
            </div>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-2 text-sm">
          <p>
            <span className="text-muted-foreground">WhatsApp:</span> {formatPhoneBR(priv?.phone_e164)}
          </p>
          <p>
            <span className="text-muted-foreground">E-mail:</span> {priv?.email}
          </p>
          <p className="text-muted-foreground pt-2 text-xs">A edição do perfil chega junto com o carômetro.</p>
          <form action={signOut} className="pt-2">
            <SubmitButton variant="outline" className="w-full">
              Sair
            </SubmitButton>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}
