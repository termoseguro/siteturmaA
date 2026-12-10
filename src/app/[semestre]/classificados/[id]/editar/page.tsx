import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";

import { PageHeader } from "@/components/brand/page-header";
import { PageTransition } from "@/components/brand/page-transition";
import { ClassifiedForm } from "@/components/classifieds/classified-form";
import { getCurrentProfile } from "@/lib/auth/guards";
import { signedClassifiedUrls } from "@/lib/storage";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Editar anúncio" };

export default async function EditarAnuncioPage({ params }: PageProps<"/[semestre]/classificados/[id]/editar">) {
  const { semestre, id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const profile = (await getCurrentProfile())!;
  const supabase = await createClient();
  const { data: c } = await supabase
    .from("classifieds")
    .select("id, author_id, category, title, body, price, currency, photo_path")
    .eq("id", id)
    .maybeSingle();
  if (!c || c.author_id !== profile.id) notFound();
  const urls = await signedClassifiedUrls([c.photo_path]);

  return (
    <PageTransition>
      <div className="flex flex-col gap-6">
        <PageHeader title="Editar anúncio" />
        <ClassifiedForm
          userId={profile.id}
          initial={{
            id: c.id,
            category: c.category,
            title: c.title,
            body: c.body,
            price: c.price === null ? "" : String(c.price).replace(".", ","),
            currency: c.currency ?? "BRL",
            photoUrl: c.photo_path ? urls[c.photo_path] : null,
          }}
          doneHref={`/${semestre}/classificados/${c.id}`}
        />
      </div>
    </PageTransition>
  );
}
