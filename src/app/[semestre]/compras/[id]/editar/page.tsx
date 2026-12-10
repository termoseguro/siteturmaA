import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";

import { PageHeader } from "@/components/brand/page-header";
import { PageTransition } from "@/components/brand/page-transition";
import { LotForm } from "@/components/group-buys/lot-form";
import { getCurrentProfile } from "@/lib/auth/guards";
import { deadlineInput } from "@/lib/group-buys";
import { signedUrlsFor } from "@/lib/storage";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Editar lote" };

export default async function EditarLotePage({ params }: PageProps<"/[semestre]/compras/[id]/editar">) {
  const { semestre, id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const me = (await getCurrentProfile())!;
  const supabase = await createClient();
  const { data: l } = await supabase
    .from("board_posts")
    .select("id, author_id, title, description, unit_price, min_quantity, deadline, options, pickup_info, payment_info, photo_path")
    .eq("id", id)
    .maybeSingle();
  if (!l || l.author_id !== me.id) notFound();
  const photos = await signedUrlsFor("board", [l.photo_path]);
  return (
    <PageTransition>
      <div className="flex flex-col gap-6">
        <PageHeader title="Editar lote" />
        <LotForm
          userId={me.id}
          initial={{
            id: l.id,
            title: l.title,
            description: l.description ?? "",
            unitPrice: l.unit_price === null ? "" : String(l.unit_price).replace(".", ","),
            minQuantity: l.min_quantity === null ? "" : String(l.min_quantity),
            deadline: deadlineInput(l.deadline),
            options: l.options,
            pickupInfo: l.pickup_info ?? "",
            paymentInfo: l.payment_info ?? "",
            photoUrl: l.photo_path ? photos[l.photo_path] : null,
          }}
          doneHref={`/${semestre}/compras/${l.id}`}
        />
      </div>
    </PageTransition>
  );
}
