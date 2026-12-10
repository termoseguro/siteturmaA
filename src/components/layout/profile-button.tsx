"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

/**
 * Avatar no cabeçalho que leva ao perfil. Na tela inicial ele some,
 * porque a saudação já mostra o avatar grande (evita repetição).
 */
export function ProfileButton({
  name,
  src,
  homeHref,
}: {
  name: string;
  src?: string | null;
  homeHref: string;
}) {
  const pathname = usePathname();
  if (pathname === homeHref) return null;
  return (
    <Link
      href="/perfil"
      aria-label="Meu perfil"
      className={cn(
        "grid size-11 place-items-center rounded-full outline-none",
        "focus-visible:ring-ring/40 focus-visible:ring-[3px] active:scale-95 transition-transform",
      )}
    >
      <Avatar name={name} src={src} size="sm" decorative />
    </Link>
  );
}
