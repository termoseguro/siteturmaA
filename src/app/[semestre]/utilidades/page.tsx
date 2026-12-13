import type { Metadata } from "next";
import Link from "next/link";
import {
  CalendarClock,
  ClipboardCheck,
  ClipboardList,
  Coins,
  Receipt,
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
  Video,
  type LucideIcon,
} from "lucide-react";

import { PageHeader } from "@/components/brand/page-header";
import { PageTransition } from "@/components/brand/page-transition";
import { SectionHeading } from "@/components/brand/section-heading";
import { EmptyState } from "@/components/common/empty-state";
import { CATEGORY_TONE, CategoryIcon } from "@/components/links/category-icon";
import { LinkRow, type QuickLink } from "@/components/links/link-row";
import { Button } from "@/components/ui/button";
import { List, ListItem } from "@/components/ui/list";
import { getCurrentProfile, isStaff } from "@/lib/auth/guards";
import { LINK_CATEGORIES, LINK_CATEGORY_HINT, LINK_CATEGORY_LABEL, type LinkCategory } from "@/lib/links/categories";
import { getSemesterByCode } from "@/lib/semesters";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Mais" };

/** Tudo que não cabe na tab bar, agrupado por assunto. Os nomes são os mesmos dos atalhos da home. */
const SECTIONS: { title: string; items: { path: string; title: string; subtitle: string; icon: LucideIcon }[] }[] = [
  {
    title: "Estudos",
    items: [
      { path: "/horarios", title: "Horários", subtitle: "Aulas e salas da semana", icon: CalendarClock },
      { path: "/faltas", title: "Faltas", subtitle: "Quantas faltas você ainda pode ter", icon: ClipboardCheck },
      { path: "/materiais", title: "Materiais", subtitle: "Resumos, slides e provas antigas", icon: FolderOpen },
    ],
  },
  {
    title: "Falar com a representação",
    items: [
      { path: "/contato", title: "Contato", subtitle: "Mensagem com seu nome ou anônima", icon: MessageSquareText },
      { path: "/demandas", title: "Pedidos à coordenação", subtitle: "Problemas da turma e o andamento", icon: ClipboardList },
      { path: "/reunioes", title: "Reuniões", subtitle: "Pauta, atas e sugestões", icon: ScrollText },
    ],
  },
  {
    title: "Dinheiro e compras",
    items: [
      { path: "/vaquinhas", title: "Vaquinhas", subtitle: "Pague pelo Pix e veja as contas", icon: HandCoins },
      { path: "/compras", title: "Compras em grupo", subtitle: "Compras juntos saem mais baratas", icon: Package },
      { path: "/classificados", title: "Classificados", subtitle: "Venda, carona, moradia, achados", icon: ShoppingBag },
      { path: "/beneficios", title: "Benefícios", subtitle: "Descontos para a turma", icon: Gift },
      { path: "/mensalidades", title: "Mensalidades", subtitle: "Tabela da UCP em guaranis e em reais de hoje", icon: Receipt },
      { path: "/cambio", title: "Câmbio", subtitle: "Real, guarani, dólar e peso de hoje, com calculadora", icon: Coins },
      { path: "/ponte", title: "Ponte ao vivo", subtitle: "Veja o trânsito antes de atravessar", icon: Video },
    ],
  },
  {
    title: "Social",
    items: [
      { path: "/fotos", title: "Fotos da turma", subtitle: "Álbuns dos nossos dias, mande as suas", icon: Images },
      { path: "/crush", title: "Crush secreto", subtitle: "Match anônimo, só 18+", icon: Heart },
    ],
  },
];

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
        <PageHeader title="Mais" description="O resto do portal e o passo a passo da burocracia." />

        <nav aria-label="Seções do portal" className="flex flex-col gap-6">
          {SECTIONS.map((section) => (
            <section key={section.title} className="flex flex-col gap-3">
              <SectionHeading title={section.title} />
              <List>
                {section.items.map(({ path, title, subtitle, icon: Icon }) => (
                  <ListItem
                    key={path}
                    href={`/${semestre}${path}`}
                    leading={
                      <span className="bg-secondary text-primary grid size-9 place-items-center rounded-xl">
                        <Icon className="size-[1.1rem]" aria-hidden />
                      </span>
                    }
                    title={title}
                    subtitle={subtitle}
                  />
                ))}
              </List>
            </section>
          ))}
        </nav>

        {categories.length > 0 ? (
          <SectionHeading title="Links e passo a passo" className="-mb-2" />
        ) : null}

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
