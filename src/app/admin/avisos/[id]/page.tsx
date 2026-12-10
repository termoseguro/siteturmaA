import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ExternalLink } from "lucide-react";

import { AnnouncementStatusActions } from "@/components/announcements/announcement-actions";
import { AnnouncementForm } from "@/components/announcements/announcement-form";
import { BackLink } from "@/components/announcements/back-link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { List, ListItem } from "@/components/ui/list";
import { formatDateTime } from "@/lib/dates";
import { listSemesters } from "@/lib/semesters";
import { createClient } from "@/lib/supabase/server";
import { loadEditorData } from "../editor-data";

export const metadata: Metadata = { title: "Editar aviso" };

const STATUS = {
  draft: { label: "Rascunho", variant: "muted" },
  published: { label: "Publicado", variant: "success" },
  archived: { label: "Arquivado", variant: "outline" },
} as const;

const DELIVERY = {
  pending: { label: "Na fila", variant: "warning" },
  sent: { label: "Enviado", variant: "success" },
  failed: { label: "Falhou", variant: "danger" },
  skipped: { label: "Pulado", variant: "muted" },
} as const;

export default async function EditarAvisoPage({ params }: PageProps<"/admin/avisos/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const supabase = await createClient();
  const { data: a } = await supabase
    .from("announcements")
    .select(
      "id, semester_id, title, body_md, audience, is_urgent, is_official, pinned, send_whatsapp, status, published_at, announcement_groups(practical_group_id)",
    )
    .eq("id", id)
    .maybeSingle();
  if (!a) notFound();

  const [{ groups, whatsappGroups }, { data: deliveries }, { data: waNames }, semesters] = await Promise.all([
    loadEditorData(a.semester_id),
    supabase
      .from("announcement_deliveries")
      .select("id, channel, target, status, sent_at, last_error, created_at")
      .eq("announcement_id", a.id)
      .order("created_at"),
    supabase.from("whatsapp_groups").select("zapi_group_id, name").eq("semester_id", a.semester_id),
    listSemesters(),
  ]);
  const semester = semesters.find((s) => s.id === a.semester_id);
  const nameByTarget = new Map((waNames ?? []).map((g) => [g.zapi_group_id, g.name]));
  const waDeliveries = (deliveries ?? []).filter((d) => d.channel === "whatsapp");
  const status = STATUS[a.status];

  return (
    <div className="flex flex-col gap-4">
      <BackLink />
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl leading-tight font-bold tracking-[-0.02em]">Editar aviso</h1>
            <Badge variant={status.variant}>{status.label}</Badge>
          </div>
          {a.published_at ? (
            <p className="text-muted-foreground text-sm">
              Publicado em{" "}
              <time data-numeric dateTime={a.published_at}>
                {formatDateTime(a.published_at)}
              </time>
            </p>
          ) : (
            <p className="text-muted-foreground text-sm">Só a equipe vê enquanto não for publicado.</p>
          )}
        </div>
        {a.status === "published" && semester ? (
          <Button asChild variant="ghost" size="sm">
            <Link href={`/${semester.code}/avisos/${a.id}`}>
              <ExternalLink aria-hidden />
              Ver no portal
            </Link>
          </Button>
        ) : null}
      </header>

      <Card>
        <CardContent>
          <AnnouncementForm
            isNew={false}
            initial={{
              id: a.id,
              semester_id: a.semester_id,
              title: a.title,
              body: a.body_md,
              audience: a.audience,
              group_ids: a.announcement_groups.map((g) => g.practical_group_id),
              is_urgent: a.is_urgent,
              is_official: a.is_official,
              pinned: a.pinned,
              send_whatsapp: a.send_whatsapp,
              status: a.status,
            }}
            groups={groups}
            whatsappGroups={whatsappGroups}
            alreadyDelivered={waDeliveries.length}
          />
        </CardContent>
      </Card>

      {waDeliveries.length ? (
        <section className="flex flex-col gap-2 pt-2">
          <h2 className="text-lg font-bold tracking-[-0.015em]">Entregas no WhatsApp</h2>
          <List>
            {waDeliveries.map((d) => {
              const tone = DELIVERY[d.status];
              return (
                <ListItem
                  key={d.id}
                  title={nameByTarget.get(d.target) ?? d.target}
                  subtitle={
                    d.status === "failed" && d.last_error ? (
                      d.last_error
                    ) : (
                      <time data-numeric dateTime={d.sent_at ?? d.created_at}>
                        {d.sent_at ? `Enviado ${formatDateTime(d.sent_at)}` : `Na fila desde ${formatDateTime(d.created_at)}`}
                      </time>
                    )
                  }
                  trailing={<Badge variant={tone.variant}>{tone.label}</Badge>}
                />
              );
            })}
          </List>
        </section>
      ) : null}

      <Card className="mt-2">
        <CardHeader>
          <CardTitle>Situação</CardTitle>
          <CardDescription>
            Arquivar tira o aviso do portal sem apagar o histórico. Nada disso reenvia o WhatsApp.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <AnnouncementStatusActions id={a.id} status={a.status} wasPublished={Boolean(a.published_at)} />
        </CardContent>
      </Card>
    </div>
  );
}
