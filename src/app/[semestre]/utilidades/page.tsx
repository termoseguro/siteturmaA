import type { Metadata } from "next";
import Link from "next/link";
import { Link2, Plus } from "lucide-react";

import { PageHeader } from "@/components/brand/page-header";
import { PageTransition } from "@/components/brand/page-transition";
import { FeatureTile, FeatureTileGrid } from "@/components/brand/feature-tile";
import { SectionHeading } from "@/components/brand/section-heading";
import { EmptyState } from "@/components/common/empty-state";
import { CATEGORY_TONE, CategoryIcon } from "@/components/links/category-icon";
import { LinkRow, type QuickLink } from "@/components/links/link-row";
import { Button } from "@/components/ui/button";
import { List } from "@/components/ui/list";
import { getCurrentProfile, isStaff } from "@/lib/auth/guards";
import { MORE_SECTIONS } from "@/lib/more-sections";
import {
  LINK_CATEGORIES,
  LINK_CATEGORY_HINT,
  LINK_CATEGORY_LABEL,
  type LinkCategory,
} from "@/lib/links/categories";
import { getSemesterByCode } from "@/lib/semesters";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Mais" };

export default async function UtilidadesPage({
  params,
}: PageProps<"/[semestre]/utilidades">) {
  const { semestre } = await params;
  // O layout já validou o semestre e o login.
  const semester = (await getSemesterByCode(semestre))!;
  const profile = await getCurrentProfile();
  const supabase = await createClient();

  // RLS já esconde os não publicados. Vale o que é do semestre ou de todos (semester_id nulo).
  const { data: links } = await supabase
    .from("quick_links")
    .select("id, category, title, url, body_md, sort_order")
    .or(`semester_id.is.null,semester_id.eq.${semester.id}`)
    .order("sort_order")
    .order("created_at");

  const byCategory = new Map<LinkCategory, QuickLink[]>();
  for (const l of links ?? []) {
    const list = byCategory.get(l.category);
    if (list) list.push(l);
    else byCategory.set(l.category, [l]);
  }
  const categories = LINK_CATEGORIES.filter((c) => byCategory.has(c));

  return (
    <PageTransition>
      <div className="flex flex-col gap-7">
        <PageHeader
          title="Mais"
          description="O resto do portal e o passo a passo da burocracia."
        />

        <nav aria-label="Seções do portal" className="flex flex-col gap-6">
          {MORE_SECTIONS.map((section) => (
            <section key={section.title} className="flex flex-col gap-3">
              <SectionHeading title={section.title} />
              <FeatureTileGrid>
                {section.items.map(
                  ({ path, tone, title, subtitle, icon: Icon }, i) => (
                    <FeatureTile
                      key={path}
                      href={`/${semestre}${path}`}
                      tone={tone}
                      title={title}
                      subtitle={subtitle}
                      icon={<Icon aria-hidden />}
                      wide={
                        section.items.length % 2 === 1 &&
                        i === section.items.length - 1
                      }
                    />
                  ),
                )}
              </FeatureTileGrid>
            </section>
          ))}
        </nav>

        {categories.length > 0 ? (
          <SectionHeading title="Links e passo a passo" className="-mb-2" />
        ) : null}

        {categories.length > 2 ? (
          <nav
            aria-label="Categorias"
            className="-mx-4 -mt-2 overflow-x-auto px-4 [scrollbar-width:none]"
          >
            <ul className="flex gap-2">
              {categories.map((c) => (
                <li key={c}>
                  <a
                    href={`#${c}`}
                    className="bg-card text-foreground/80 hover:text-foreground inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm font-semibold whitespace-nowrap transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40 [&_svg]:size-4"
                  >
                    <CategoryIcon category={c} />
                    {LINK_CATEGORY_LABEL[c]}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        ) : null}

        {categories.length === 0 ? (
          <div className="flex flex-col items-center gap-3">
            <EmptyState
              icon={<Link2 aria-hidden />}
              title="Nenhum link por enquanto"
              description="Secretaria, atestado, boletos e materiais vão ficar reunidos aqui."
            />
            {isStaff(profile) ? (
              <Button asChild variant="outline">
                <Link href="/admin/links/novo">
                  <Plus aria-hidden /> Cadastrar o primeiro link
                </Link>
              </Button>
            ) : null}
          </div>
        ) : (
          categories.map((c) => (
            <section
              key={c}
              id={c}
              aria-labelledby={`cat-${c}`}
              className="flex scroll-mt-20 flex-col gap-3"
            >
              <div className="flex items-center gap-3 px-1">
                <span
                  className={cn(
                    "grid size-9 shrink-0 place-items-center rounded-xl [&_svg]:size-[1.1rem]",
                    CATEGORY_TONE[c],
                  )}
                >
                  <CategoryIcon category={c} />
                </span>
                <div className="min-w-0">
                  <h2
                    id={`cat-${c}`}
                    className="text-xl leading-tight font-bold tracking-[-0.02em]"
                  >
                    {LINK_CATEGORY_LABEL[c]}
                  </h2>
                  <p className="text-muted-foreground text-sm">
                    {LINK_CATEGORY_HINT[c]}
                  </p>
                </div>
              </div>
              <List>
                {byCategory.get(c)!.map((l) => (
                  <LinkRow key={l.id} link={l} tone={CATEGORY_TONE[c]} />
                ))}
              </List>
            </section>
          ))
        )}
      </div>
    </PageTransition>
  );
}
