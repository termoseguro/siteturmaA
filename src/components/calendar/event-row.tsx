import { ChevronDown, MapPin, Users } from "lucide-react";

import { KindIcon } from "@/components/calendar/kind-icon";
import { Badge } from "@/components/ui/badge";
import { shortDate } from "@/lib/calendar/dates";
import type { CalendarItem } from "@/lib/calendar/events";
import { EVENT_KIND_LABEL, EVENT_KIND_TONE } from "@/lib/calendar/kinds";
import { cn } from "@/lib/utils";

/**
 * Linha de evento dentro de <List>: horário + ícone do tipo, título, local/grupo e etiqueta.
 * Com descrição, vira um <details> (abre no toque, funciona sem JavaScript).
 */
export function EventRow({ item }: { item: CalendarItem }) {
  const tone = EVENT_KIND_TONE[item.kind];
  const multiDay = item.endDay !== item.day;

  const head = (
    <div className="flex min-h-16 items-center gap-3 py-3 pr-4 pl-4">
      <span
        className={cn(
          "grid size-11 shrink-0 place-items-center rounded-xl [&_svg]:size-[1.15rem]",
          item.canceled ? "bg-muted text-muted-foreground" : tone.tile,
        )}
      >
        <KindIcon kind={item.kind} />
      </span>
      <span className="min-w-0 flex-1">
        <span
          className={cn(
            "block text-[0.95rem] leading-snug font-semibold text-pretty",
            item.canceled && "text-muted-foreground line-through decoration-1",
          )}
        >
          {item.title}
        </span>
        <span className="text-muted-foreground mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[0.8rem] leading-snug">
          <span data-numeric className="text-foreground/80 font-medium">
            {item.time ?? (multiDay ? `até ${shortDate(item.endDay)}` : "Dia inteiro")}
          </span>
          {item.location ? (
            <span className="inline-flex min-w-0 items-center gap-1">
              <MapPin className="size-3.5 shrink-0" aria-hidden />
              <span className="truncate">{item.location}</span>
            </span>
          ) : null}
          {item.groupName ? (
            <span className="inline-flex items-center gap-1">
              <Users className="size-3.5 shrink-0" aria-hidden />
              {item.groupName}
            </span>
          ) : null}
        </span>
      </span>
      <span className="flex shrink-0 flex-col items-end gap-1">
        {item.canceled ? (
          <Badge variant="muted">Cancelado</Badge>
        ) : (
          <Badge variant={tone.badge}>{EVENT_KIND_LABEL[item.kind]}</Badge>
        )}
      </span>
      {item.description ? (
        <ChevronDown
          className="text-muted-foreground/60 size-4 shrink-0 transition-transform duration-200 group-open/ev:rotate-180"
          aria-hidden
        />
      ) : null}
    </div>
  );

  return (
    <li className="group/li not-first:border-t">
      {item.description ? (
        <details className="group/ev">
          <summary className="hover:bg-accent/70 focus-visible:bg-accent cursor-pointer list-none transition-colors outline-none [&::-webkit-details-marker]:hidden">
            {head}
          </summary>
          <p className="text-muted-foreground -mt-1 pr-4 pb-4 pl-[4.5rem] text-sm whitespace-pre-line text-pretty">
            {item.description}
          </p>
        </details>
      ) : (
        head
      )}
    </li>
  );
}
