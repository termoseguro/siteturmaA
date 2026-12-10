import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { LinkForm } from "@/components/links/admin/link-form";
import { Card, CardContent } from "@/components/ui/card";
import { listSemesters } from "@/lib/semesters";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Editar link" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function EditLinkPage({ params }: PageProps<"/admin/links/[id]">) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();

  const supabase = await createClient();
  const [{ data: link }, semesters] = await Promise.all([
    supabase.from("quick_links").select("*").eq("id", id).maybeSingle(),
    listSemesters(),
  ]);
  if (!link) notFound();

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-5">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold tracking-[-0.02em]">Editar link</h1>
        <p className="text-muted-foreground truncate text-sm">{link.title}</p>
      </header>
      <Card>
        <CardContent>
          <LinkForm
            semesters={semesters}
            backHref="/admin/links"
            initial={{
              id: link.id,
              category: link.category,
              title: link.title,
              url: link.url ?? "",
              body_md: link.body_md ?? "",
              scope: link.semester_id ?? "all",
              is_published: link.is_published,
              include_in_kb: link.include_in_kb,
            }}
          />
        </CardContent>
      </Card>
    </div>
  );
}
