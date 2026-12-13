import Link from "next/link";

import { CLASSIFIED_TONE, ClassifiedIcon } from "@/components/classifieds/category-icon";
import { Badge } from "@/components/ui/badge";
import { CLASSIFIED_CATEGORY_LABEL, formatPrice, type ClassifiedCategory } from "@/lib/classifieds";
import { cn } from "@/lib/utils";

export type ClassifiedTileData = {
  id: string;
  category: ClassifiedCategory;
  title: string;
  price: number | null;
  currency: string | null;
  photoUrl: string | null;
  authorName: string;
  badge?: { label: string; variant: "muted" | "warning" | "danger" | "success" };
};

/** Cartão do anúncio na grade: foto (ou ícone da categoria), título, preço e quem anuncia. */
export function ClassifiedTile({ item, href }: { item: ClassifiedTileData; href: string }) {
  const price = formatPrice(item.price, item.currency);
  return (
    <li>
      <Link
        href={href}
        className="squircle bg-card shadow-card focus-visible:ring-ring/40 group flex h-full flex-col overflow-hidden rounded-2xl border outline-none transition-transform duration-200 focus-visible:ring-[3px] active:scale-[0.98]"
      >
        {item.photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- URL temporária do Storage privado
          <img src={item.photoUrl} alt="" loading="lazy" className="bg-muted aspect-[4/3] w-full object-cover" />
        ) : (
          <div className={cn("grid aspect-[4/3] w-full place-items-center [&_svg]:size-9", CLASSIFIED_TONE[item.category])}>
            <ClassifiedIcon category={item.category} />
          </div>
        )}
        <div className="flex flex-1 flex-col gap-1 p-3">
          <span className="text-muted-foreground flex items-center gap-1 text-xs font-semibold">
            {CLASSIFIED_CATEGORY_LABEL[item.category]}
            {item.badge ? (
              <Badge variant={item.badge.variant} className="ml-auto">
                {item.badge.label}
              </Badge>
            ) : null}
          </span>
          <span className="line-clamp-2 text-[0.95rem] leading-snug font-bold tracking-[-0.01em]">{item.title}</span>
          <span className="mt-auto flex items-baseline justify-between gap-2 pt-1">
            <span data-numeric className="text-primary text-sm font-extrabold">
              {price ?? "A combinar"}
            </span>
            <span className="text-muted-foreground truncate text-xs">{item.authorName}</span>
          </span>
        </div>
      </Link>
    </li>
  );
}
