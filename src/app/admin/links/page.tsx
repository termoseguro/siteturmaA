import type { Metadata } from "next";
import Link from "next/link";
import { Link2, ListChecks, Plus } from "lucide-react";

import { EmptyState } from "@/components/common/empty-state";
import { CATEGORY_TONE, CategoryIcon } from "@/components/links/category-icon";
import { LinkActions } from "@/components/links/admin/link-actions";
import { linkHost } from "@/components/links/link-row";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { LINK_CATEGORIES, LINK_CATEGORY_LABEL, type LinkCategory } from "@/lib/links/categories";
import { listSemesters } from "@/lib/semesters";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Links rápidos" };

type Row = {
  id: string;
  category: LinkCategory;
  title: string;
  url: string | null;
  body_md: string | null;
  is_published: boolean;
  semester_id: string | null;
};

export default async function AdminLinksPage() {
  const supabase = await createClient();
  const [{ data: links }, semesters] = await Promise.all([
    supabase
      .from("quick_links")
      .select("id, category, title, url, body_md, is_published, semester_id")
      .order("sort_order")
      .order("created_at"),
    listSemesters(),
  ]);
  const semesterCode = new Map(semesters.map((s) => [s.id, s.code]));

  const byCategory = new Map<LinkCategory, Row[]>();
  for (const l of links ?? []) {
    const list = byCategory.get(l.category);
    if (list) list.push(l);
    else byCategory.set(l.category, [l]);
  }
  const categories = LINK_CATEGORIES.filter((c) => byCategory.has(c));

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-bold tracking-[-0.02em]">Links rápidos</h1>
          <p className="text-muted-foreground text-sm text-pretty">
            Secretaria, atestado, financeiro e materiais na aba Utilidades. Use as setas para definir a ordem.
          </p>
        </div>
        <Button asChild>
          <Link href="/admin/links/novo">
            <Plus aria-hidden /> Novo link
          </Link>
        </Button>
      </header>

      {categories.length === 0 ? (
        <EmptyState
          icon={<Link2 aria-hidden />}
          title="Nenhum link ainda"
          description="Comece pelo que a turma mais pergunta: como entregar atestado e onde fica cada sala."
        />
      ) : (
        categories.map((c) => {
          const list = byCategory.get(c)!;
          return (
            <section key={c} aria-labelledby={`cat-${c}`} className="flex flex-col gap-2">
              <h2 id={`cat-${c}`} className="flex items-center gap-2 px-1 text-base font-bold tracking-[-0.01em]">
                <span className={cn("grid size-7 place-items-center rounded-lg [&_svg]:size-4", CATEGORY_TONE[c])}>
                  <CategoryIcon category={c} />
                </span>
                {LINK_CATEGORY_LABEL[c]}
              </h2>
              <ul className="surface squircle flex flex-col overflow-hidden rounded-2xl">
                {list.map((l, i) => (
                  <li
                    key={l.id}
                    className="flex flex-col gap-1 py-2.5 pr-2 pl-4 not-first:border-t sm:flex-row sm:items-center sm:gap-3"
                  >
                    <div className={cn("min-w-0 flex-1", !l.is_published && "opacity-60")}>
                      <Link
                        href={`/admin/links/${l.id}`}
                        className="block truncate rounded text-sm font-semibold outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/40"
                      >
                        {l.title}
                      </Link>
                      <div className="text-muted-foreground mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                        {l.url ? <span className="max-w-56 truncate">{linkHost(l.url)}</span> : null}
                        {l.body_md ? (
                          <span className="inline-flex items-center gap-1">
                            <ListChecks className="size-3.5" aria-hidden /> Passo a passo
                          </span>
                        ) : null}
                        {l.semester_id ? (
                          <Badge variant="outline" className="px-2 py-0">
                            Só /{semesterCode.get(l.semester_id) ?? "?"}
                          </Badge>
                        ) : null}
                        {!l.is_published ? (
                          <Badge variant="muted" className="px-2 py-0">
                            Oculto
                          </Badge>
                        ) : null}
                      </div>
                    </div>
                    <div className="-ml-2 sm:ml-0">
                      <LinkActions
                        id={l.id}
                        title={l.title}
                        published={l.is_published}
                        isFirst={i === 0}
                        isLast={i === list.length - 1}
                        editHref={`/admin/links/${l.id}`}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          );
        })
      )}
    </div>
  );
}
