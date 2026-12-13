import type { Metadata } from "next";
import Link from "next/link";
import {
  CalendarClock,
  ClipboardCheck,
  ClipboardList,
  FolderOpen,
  Gift,
  HandCoins,
  Heart,
  Images,
  Link2,
  MessageSquareText,
  Package,
  Plus,
  ScrollText,
  ShoppingBag,
} from "lucide-react";

import { PageHeader } from "@/components/brand/page-header";
import { PageTransition } from "@/components/brand/page-transition";
import { QuickAction, QuickActionGrid } from "@/components/brand/quick-action";
import { EmptyState } from "@/components/common/empty-state";
import { CATEGORY_TONE, CategoryIcon } from "@/components/links/category-icon";
import { LinkRow, type QuickLink } from "@/components/links/link-row";
import { Button } from "@/components/ui/button";
import { List } from "@/components/ui/list";
import { getCurrentProfile, isStaff } from "@/lib/auth/guards";
import { LINK_CATEGORIES, LINK_CATEGORY_HINT, LINK_CATEGORY_LABEL, type LinkCategory } from "@/lib/links/categories";
import { getSemesterByCode } from "@/lib/semesters";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Utilidades" };

export default async function UtilidadesPage({ params }: PageProps<"/[semestre]/utilidades">) {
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
        <PageHeader title="Mais" description="Tudo da turma e o passo a passo da burocracia, num lugar só." />

        <QuickActionGrid aria-label="Seções do portal">
          <QuickAction href={`/${semestre}/materiais`} label="Materiais" tone="blue" icon={<FolderOpen aria-hidden />} />
          <QuickAction href={`/${semestre}/fotos`} label="Fotos" tone="pink" icon={<Images aria-hidden />} />
          <QuickAction href={`/${semestre}/reunioes`} label="Reuniões" tone="violet" icon={<ScrollText aria-hidden />} />
          <QuickAction href={`/${semestre}/classificados`} label="Classificados" tone="coral" icon={<ShoppingBag aria-hidden />} />
          <QuickAction href={`/${semestre}/vaquinhas`} label="Vaquinhas" tone="green" icon={<HandCoins aria-hidden />} />
          <QuickAction href={`/${semestre}/compras`} label="Compras" tone="amber" icon={<Package aria-hidden />} />
          <QuickAction href={`/${semestre}/beneficios`} label="Benefícios" tone="pink" icon={<Gift aria-hidden />} />
          <QuickAction href={`/${semestre}/crush`} label="Crush secreto" tone="coral" icon={<Heart aria-hidden />} />
          <QuickAction href={`/${semestre}/demandas`} label="Demandas" tone="green" icon={<ClipboardList aria-hidden />} />
          <QuickAction href={`/${semestre}/contato`} label="Contato" tone="violet" icon={<MessageSquareText aria-hidden />} />
          <QuickAction href={`/${semestre}/faltas`} label="Faltas" tone="pink" icon={<ClipboardCheck aria-hidden />} />
          <QuickAction href={`/${semestre}/horarios`} label="Horários" tone="amber" icon={<CalendarClock aria-hidden />} />
        </QuickActionGrid>

        {categories.length > 2 ? (
          <nav aria-label="Categorias" className="-mx-4 -mt-2 overflow-x-auto px-4 [scrollbar-width:none]">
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
            <section key={c} id={c} aria-labelledby={`cat-${c}`} className="flex scroll-mt-20 flex-col gap-3">
              <div className="flex items-center gap-3 px-1">
                <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl [&_svg]:size-[1.1rem]", CATEGORY_TONE[c])}>
                  <CategoryIcon category={c} />
                </span>
                <div className="min-w-0">
                  <h2 id={`cat-${c}`} className="text-xl leading-tight font-bold tracking-[-0.02em]">
                    {LINK_CATEGORY_LABEL[c]}
                  </h2>
                  <p className="text-muted-foreground text-sm">{LINK_CATEGORY_HINT[c]}</p>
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
