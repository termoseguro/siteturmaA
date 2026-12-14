import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { parsePhoneNumberFromString } from "libphonenumber-js/max";

import { requireStudent } from "@/lib/auth/guards";
import { isPhoneCountry, type PhoneCountry } from "@/lib/phone";
import { getMyPracticalGroup } from "@/lib/practical-groups";
import { signedAvatarUrls } from "@/lib/storage";
import { createClient } from "@/lib/supabase/server";
import { ProfileForm } from "./profile-form";

export const metadata: Metadata = { title: "Editar perfil" };
export const viewport: Viewport = { viewportFit: "cover" };

/** Separa o número salvo (E.164) em país + número nacional, para preencher o campo. */
function splitPhone(e164: string | null | undefined): { country: PhoneCountry; national: string } {
  if (!e164) return { country: "BR", national: "" };
  const parsed = parsePhoneNumberFromString(e164);
  if (parsed?.country && isPhoneCountry(parsed.country)) {
    return { country: parsed.country, national: parsed.formatNational() };
  }
  // País fora da lista: mantém o número internacional (o "+" define o país ao salvar).
  return { country: "BR", national: parsed?.formatInternational() ?? e164 };
}

export default async function EditarPerfilPage() {
  const profile = await requireStudent();
  const supabase = await createClient();
  const [{ data: priv }, practical, { data: rel }] = await Promise.all([
    supabase.from("student_private").select("phone_e164").eq("student_id", profile.id).maybeSingle(),
    getMyPracticalGroup(profile.id),
    supabase.from("relationship_status").select("status, visibility").eq("student_id", profile.id).maybeSingle(),
  ]);
  const urls = await signedAvatarUrls([profile.avatar_path]);
  const avatar = profile.avatar_path ? (urls[profile.avatar_path] ?? null) : null;
  const phone = splitPhone(priv?.phone_e164);

  return (
    <main className="mx-auto w-full max-w-lg flex-1 px-5 pt-[max(0.75rem,env(safe-area-inset-top))]">
      <Link
        href="/perfil"
        className="text-primary hover:bg-primary/8 focus-visible:ring-ring/40 -ml-2 inline-flex min-h-11 items-center gap-0.5 rounded-full pr-3 pl-1.5 text-[0.95rem] font-semibold transition-colors outline-none focus-visible:ring-[3px]"
      >
        <ChevronLeft className="size-5" aria-hidden /> Perfil
      </Link>
      <h1 className="pt-3 pb-5 text-[2rem] leading-[1.1] font-extrabold tracking-[-0.03em]">Editar perfil</h1>

      <ProfileForm
        userId={profile.id}
        avatarUrl={avatar}
        practical={practical}
        defaults={{
          fullName: profile.full_name,
          displayName: profile.display_name ?? "",
          phoneCountry: phone.country,
          phone: phone.national,
          city: profile.city ?? "",
          carpool: profile.carpool,
          isTutor: profile.is_tutor,
          hideContact: profile.hide_contact,
          bio: profile.bio ?? "",
          instagram: profile.instagram ?? "",
          hometown: profile.hometown ?? "",
          languages: profile.languages,
          canHelp: profile.can_help,
          needsHelp: profile.needs_help,
          interests: profile.interests,
          relationshipStatus: rel?.status ?? "",
          relationshipVisibility: rel?.visibility === "turma" ? "turma" : "crush",
        }}
      />
    </main>
  );
}
