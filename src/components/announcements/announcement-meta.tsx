import { BadgeCheck, Megaphone, Pin, TriangleAlert } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

type Flags = { is_urgent: boolean; is_official: boolean; pinned?: boolean };

/** Ícone redondo do aviso (urgente em vermelho, oficial e comum na cor da marca). */
export function AnnouncementIcon({ a, size = "md" }: { a: Flags; size?: "md" | "lg" }) {
  const Icon = a.is_urgent ? TriangleAlert : a.is_official ? BadgeCheck : Megaphone;
  return (
    <span
      className={cn(
        "grid shrink-0 place-items-center rounded-full",
        size === "lg" ? "size-12 [&_svg]:size-6" : "size-10 [&_svg]:size-[1.1rem]",
        a.is_urgent ? "bg-destructive/12 text-destructive" : "bg-primary/10 text-primary",
      )}
    >
      <Icon aria-hidden />
    </span>
  );
}

/** Etiquetas do aviso: urgente, oficial e (opcional) fixado. */
export function AnnouncementBadges({ a, showPinned = false }: { a: Flags; showPinned?: boolean }) {
  if (!a.is_urgent && !a.is_official && !(showPinned && a.pinned)) return null;
  return (
    <span className="flex flex-wrap gap-1">
      {a.is_urgent ? <Badge variant="destructive">Urgente</Badge> : null}
      {a.is_official ? <Badge variant="secondary">Oficial</Badge> : null}
      {showPinned && a.pinned ? (
        <Badge variant="muted">
          <Pin aria-hidden />
          Fixado
        </Badge>
      ) : null}
    </span>
  );
}

/** "Turma toda" ou "Grupo 1, Grupo 3". */
export function audienceLabel(audience: string, groupNames: string[]): string {
  if (audience !== "groups") return "Turma toda";
  return groupNames.length ? groupNames.join(", ") : "Grupos práticos";
}
