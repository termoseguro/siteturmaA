import Link from "next/link";
import { Cake } from "lucide-react";

import { SectionHeading } from "@/components/brand/section-heading";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { List, ListItem } from "@/components/ui/list";

export type BirthdayItem = {
  id: string;
  name: string;
  avatarUrl: string | null;
  /** 0 = hoje, 1 = amanhã… */
  inDays: number;
  label: string;
  isMe: boolean;
};

/** Aniversariantes dos próximos 7 dias (sem o ano, como no carômetro). */
export function BirthdaysWeek({ items, base }: { items: BirthdayItem[]; base: string }) {
  if (!items.length) return null;
  return (
    <section className="flex flex-col gap-3">
      <SectionHeading title="Aniversariantes da semana" icon={<Cake aria-hidden />} />
      <List>
        {items.map((b) => (
          <ListItem
            key={b.id}
            leading={<Avatar name={b.name} src={b.avatarUrl} size="md" decorative />}
            title={b.isMe ? `${b.name} (você!)` : b.name}
            subtitle={b.inDays === 0 ? "Hoje" : b.inDays === 1 ? "Amanhã" : b.label}
            trailing={
              b.inDays === 0 && !b.isMe ? (
                <Link
                  href={`${base}/mural?elogiar=${b.id}`}
                  className="bg-highlight text-highlight-foreground focus-visible:ring-ring/40 inline-flex h-9 items-center rounded-full px-3 text-sm font-bold outline-none focus-visible:ring-[3px]"
                >
                  Dar parabéns
                </Link>
              ) : b.inDays === 0 ? (
                <Badge variant="highlight">Hoje</Badge>
              ) : undefined
            }
          />
        ))}
      </List>
    </section>
  );
}
