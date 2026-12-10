import type { Metadata } from "next";
import Link from "next/link";
import { Megaphone, Plus, TriangleAlert } from "lucide-react";

import { AnnouncementIcon, audienceLabel } from "@/components/announcements/announcement-meta";
import { EmptyState } from "@/components/common/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { List, ListItem } from "@/components/ui/list";
import { formatDate } from "@/lib/dates";
import { getActiveSemester } from "@/lib/semesters";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Avisos" };

const TABS = [
  { value: "published", label: "Publicados" },
  { value: "draft", label: "Rascunhos" },
  { value: "archived", label: "Arquivados" },
] as const;
type Tab = (typeof TABS)[number]["value"];

type Row = {
  id: string;
  title: string;
  status: Tab;
  is_urgent: boolean;
  is_official: boolean;
  pinned: boolean;
  audience: string;
  send_whatsapp: boolean;
  published_at: string | null;
  updated_at: string;
  announcement_groups: { practical_groups: { name: string } | null }[];
  announcement_deliveries: { channel: string; status: string }[];
};

/** Resumo da entrega no WhatsApp para a linha da lista. */
function whatsappBadge(a: Row) {
  if (a.status !== "published" && a.status !== "archived") return null;
  const wa = a.announcement_deliveries.filter((d) => d.channel === "whatsapp");
  if (!a.send_whatsapp || wa.length === 0) return null;
  if (wa.some((d) => d.status === "failed")) return <Badge variant="danger">WhatsApp falhou</Badge>;
  if (wa.every((d) => d.status === "sent")) return <Badge variant="success">No WhatsApp</Badge>;
  return <Badge variant="warning">Na fila</Badge>;
}

export default async function AdminAvisosPage({ searchParams }: PageProps<"/admin/avisos">) {
  const params = await searchParams;
  const tab: Tab = TABS.some((t) => t.value === params.status) ? (params.status as Tab) : "published";
  const semester = await getActiveSemester();

  if (!semester) {
    return (
      <EmptyState
        icon={<Megaphone aria-hidden />}
        title="Nenhum semestre ativo"
        description="Ative um semestre em Semestres e grupos para publicar avisos."
      />
    );
  }

  const supabase = await createClient();
  const [{ data }, { count: waGroups }] = await Promise.all([
    supabase
      .from("announcements")
      .select(
        "id, title, status, is_urgent, is_official, pinned, audience, send_whatsapp, published_at, updated_at, announcement_groups(practical_groups(name)), announcement_deliveries(channel, status)",
      )
      .eq("semester_id", semester.id)
      .order("pinned", { ascending: false })
      .order("updated_at", { ascending: false })
      .limit(300),
    supabase
      .from("whatsapp_groups")
      .select("id", { count: "exact", head: true })
      .eq("semester_id", semester.id)
      .eq("is_active", true),
  ]);

  const rows = (data ?? []) as Row[];
  const counts = Object.fromEntries(TABS.map((t) => [t.value, rows.filter((r) => r.status === t.value).length]));
  const visible = rows.filter((r) => r.status === tab);

  return (
    <div className="flex flex-col gap-5">
      <header className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl leading-tight font-bold tracking-[-0.02em]">Avisos</h1>
          <p className="text-muted-foreground text-sm">Publique uma vez: vai para o portal e para o WhatsApp.</p>
        </div>
        <Button asChild variant="brand" className="shrink-0">
          <Link href="/admin/avisos/novo">
            <Plus aria-hidden />
            Novo aviso
          </Link>
        </Button>
      </header>

      {!waGroups ? (
        <p className="bg-warning/12 text-warning flex items-start gap-2.5 rounded-xl px-3.5 py-3 text-sm text-pretty">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>
            Nenhum grupo de WhatsApp vinculado a este semestre. Os avisos aparecem no portal, mas não entram na fila do
            bot até os grupos serem cadastrados.
          </span>
        </p>
      ) : null}

      <nav aria-label="Filtrar por situação" className="flex flex-wrap gap-2">
        {TABS.map((t) => {
          const active = t.value === tab;
          return (
            <Link
              key={t.value}
              href={`/admin/avisos?status=${t.value}`}
              replace
              aria-current={active ? "page" : undefined}
              className={cn(
                "inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40",
                active ? "bg-primary text-primary-foreground border-primary" : "bg-card text-foreground/80 hover:bg-accent",
              )}
            >
              {t.label}
              <span
                data-numeric
                className={cn("rounded-full px-1.5 text-xs", active ? "bg-primary-foreground/20" : "bg-muted")}
              >
                {counts[t.value]}
              </span>
            </Link>
          );
        })}
      </nav>

      {visible.length === 0 ? (
        <EmptyState
          icon={<Megaphone aria-hidden />}
          title={
            tab === "published" ? "Nenhum aviso publicado" : tab === "draft" ? "Nenhum rascunho" : "Nada arquivado"
          }
          description={tab === "published" ? "Crie o primeiro: ele aparece na home de todo mundo." : undefined}
        />
      ) : (
        <List>
          {visible.map((a) => {
            const groups = a.announcement_groups.map((g) => g.practical_groups?.name).filter(Boolean) as string[];
            const when = a.status === "published" && a.published_at ? a.published_at : a.updated_at;
            return (
              <ListItem
                key={a.id}
                href={`/admin/avisos/${a.id}`}
                leading={<AnnouncementIcon a={a} />}
                title={a.title}
                subtitle={
                  <>
                    <time data-numeric dateTime={when}>
                      {a.status === "published" ? "" : "Editado "}
                      {formatDate(when)}
                    </time>
                    <span>, {audienceLabel(a.audience, groups)}</span>
                  </>
                }
                trailing={
                  <span className="flex flex-wrap justify-end gap-1">
                    {a.is_urgent ? <Badge variant="destructive">Urgente</Badge> : null}
                    {a.pinned ? <Badge variant="muted">Fixado</Badge> : null}
                    {whatsappBadge(a)}
                  </span>
                }
              />
            );
          })}
        </List>
      )}
    </div>
  );
}
