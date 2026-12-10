import type { Metadata } from "next";

import { LinkForm } from "@/components/links/admin/link-form";
import { Card, CardContent } from "@/components/ui/card";
import { LINK_CATEGORIES, type LinkCategory } from "@/lib/links/categories";
import { listSemesters } from "@/lib/semesters";

export const metadata: Metadata = { title: "Novo link" };

export default async function NewLinkPage({ searchParams }: PageProps<"/admin/links/novo">) {
  const { categoria } = await searchParams;
  const semesters = await listSemesters();
  const category = LINK_CATEGORIES.includes(categoria as LinkCategory) ? (categoria as LinkCategory) : "secretaria";

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-5">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold tracking-[-0.02em]">Novo link</h1>
        <p className="text-muted-foreground text-sm">Um link, um passo a passo ou os dois.</p>
      </header>
      <Card>
        <CardContent>
          <LinkForm
            semesters={semesters}
            backHref="/admin/links"
            initial={{
              category,
              title: "",
              url: "",
              body_md: "",
              scope: "all",
              is_published: true,
              include_in_kb: true,
            }}
          />
        </CardContent>
      </Card>
    </div>
  );
}
