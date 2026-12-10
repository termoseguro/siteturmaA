import type { Metadata } from "next";
import Link from "next/link";
import { Plus, ShoppingBag } from "lucide-react";

import { PageHeader } from "@/components/brand/page-header";
import { PageTransition } from "@/components/brand/page-transition";
import { SectionHeading } from "@/components/brand/section-heading";
import { ClassifiedIcon } from "@/components/classifieds/category-icon";
import { ClassifiedTile, type ClassifiedTileData } from "@/components/classifieds/classified-tile";
import { EmptyState } from "@/components/common/empty-state";
import { Button } from "@/components/ui/button";
import { getCurrentProfile } from "@/lib/auth/guards";
import {
  CLASSIFIED_CATEGORIES,
  CLASSIFIED_CATEGORY_LABEL,
  daysLeft,
  type ClassifiedCategory,
} from "@/lib/classifieds";
import { signedClassifiedUrls } from "@/lib/storage";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Classificados" };

const SELECT =
  "id, author_id, category, title, price, currency, photo_path, status, expires_at, created_at, author:profiles!classifieds_author_id_fkey(full_name, display_name)";

export default async function ClassificadosPage({ params, searchParams }: PageProps<"/[semestre]/classificados">) {
  const { semestre } = await params;
  const sp = await searchParams;
  const filter = (CLASSIFIED_CATEGORIES as readonly string[]).includes(String(sp.categoria))
    ? (sp.categoria as ClassifiedCategory)
    : null;
  const profile = (await getCurrentProfile())!;
  const supabase = await createClient();
  const base = `/${semestre}/classificados`;
  const nowIso = new Date().toISOString();

  let feedQuery = supabase
    .from("classifieds")
    .select(SELECT)
    .eq("status", "active")
    .gt("expires_at", nowIso)
    .neq("author_id", profile.id)
    .order("created_at", { ascending: false })
    .limit(60);
  if (filter) feedQuery = feedQuery.eq("category", filter);

  const [{ data: feed }, { data: mine }] = await Promise.all([
    feedQuery,
    supabase.from("classifieds").select(SELECT).eq("author_id", profile.id).order("created_at", { ascending: false }).limit(20),
  ]);

  const urls = await signedClassifiedUrls([...(feed ?? []), ...(mine ?? [])].map((c) => c.photo_path));
  const toTile = (c: NonNullable<typeof feed>[number], own = false): ClassifiedTileData => {
    const expired = new Date(c.expires_at) <= new Date();
    let badge: ClassifiedTileData["badge"];
    if (own) {
      if (c.status === "hidden") badge = { label: "Oculto", variant: "danger" };
      else if (c.status === "closed") badge = { label: "Encerrado", variant: "muted" };
      else if (expired) badge = { label: "Vencido", variant: "warning" };
      else badge = { label: `${daysLeft(c.expires_at)}d`, variant: "success" };
    }
    return {
      id: c.id,
      category: c.category,
      title: c.title,
      price: c.price,
      currency: c.currency,
      photoUrl: c.photo_path ? (urls[c.photo_path] ?? null) : null,
      authorName: own ? "Você" : c.author?.display_name || c.author?.full_name.split(" ")[0] || "Colega",
      badge,
    };
  };

  const chip = (active: boolean) =>
    cn(
      "inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm font-semibold whitespace-nowrap transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40 [&_svg]:size-4",
      active ? "bg-primary text-primary-foreground border-primary" : "bg-card text-foreground/80 hover:text-foreground",
    );

  return (
    <PageTransition>
      <div className="flex flex-col gap-7">
        <PageHeader title="Classificados" description="Compra, venda, carona, moradia e achados da turma.">
          <Button asChild variant="brand" className="mt-3 self-start">
            <Link href={`${base}/novo`}>
              <Plus aria-hidden /> Anunciar
            </Link>
          </Button>
        </PageHeader>

        <nav aria-label="Filtrar por tipo" className="-mx-4 -mt-2 overflow-x-auto px-4 [scrollbar-width:none]">
          <ul className="flex gap-2">
            <li>
              <Link href={base} className={chip(!filter)} aria-current={!filter ? "page" : undefined}>
                Tudo
              </Link>
            </li>
            {CLASSIFIED_CATEGORIES.map((c) => (
              <li key={c}>
                <Link
                  href={`${base}?categoria=${c}`}
                  className={chip(filter === c)}
                  aria-current={filter === c ? "page" : undefined}
                >
                  <ClassifiedIcon category={c} />
                  {CLASSIFIED_CATEGORY_LABEL[c]}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        {feed && feed.length > 0 ? (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {feed.map((c) => (
              <ClassifiedTile key={c.id} item={toTile(c)} href={`${base}/${c.id}`} />
            ))}
          </ul>
        ) : (
          <EmptyState
            icon={<ShoppingBag aria-hidden />}
            title={filter ? `Nada em ${CLASSIFIED_CATEGORY_LABEL[filter]} por enquanto` : "Nenhum anúncio por enquanto"}
            description="Que tal começar? Livro parado, jaleco, carona pela ponte: alguém da turma precisa."
          />
        )}

        {mine && mine.length > 0 ? (
          <section className="flex flex-col gap-3">
            <SectionHeading title="Meus anúncios" />
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {mine.map((c) => (
                <ClassifiedTile key={c.id} item={toTile(c, true)} href={`${base}/${c.id}`} />
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </PageTransition>
  );
}
