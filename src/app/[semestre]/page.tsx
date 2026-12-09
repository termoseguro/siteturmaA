import Link from "next/link";
import { CalendarDays, Megaphone } from "lucide-react";

import { EmptyState } from "@/components/common/empty-state";
import { CompleteProfileCard } from "@/components/students/complete-profile-card";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getCurrentProfile } from "@/lib/auth/guards";
import { formatDateTime } from "@/lib/dates";
import { getSemesterByCode } from "@/lib/semesters";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";

const EVENT_LABEL: Record<string, string> = {
  prova: "Prova",
  entrega: "Entrega",
  feriado: "Feriado",
  aula_extra: "Aula extra",
  outro: "Evento",
};

export default async function SemesterHome({ params }: PageProps<"/[semestre]">) {
  const { semestre } = await params;
  // O layout já validou o semestre e o login; aqui só buscamos os dados.
  const semester = (await getSemesterByCode(semestre))!;
  const profile = await getCurrentProfile();
  const supabase = await createClient();

  const service = createServiceClient();
  const [{ data: events }, { data: announcements }, { data: groups }, { data: membership }] = await Promise.all([
    supabase
      .from("calendar_events")
      .select("id, kind, title, starts_at, all_day, location")
      .eq("semester_id", semester.id)
      .is("canceled_at", null)
      .gte("starts_at", new Date().toISOString())
      .order("starts_at")
      .limit(5),
    supabase
      .from("announcements")
      .select("id, title, is_urgent, is_official, published_at")
      .eq("semester_id", semester.id)
      .eq("status", "published")
      .order("pinned", { ascending: false })
      .order("published_at", { ascending: false })
      .limit(3),
    // Leituras não sensíveis: grupos do semestre e o grupo do próprio aluno.
    service.from("practical_groups").select("id, name").eq("semester_id", semester.id).order("sort_order"),
    profile
      ? service
          .from("semester_members")
          .select("practical_group_id")
          .eq("semester_id", semester.id)
          .eq("student_id", profile.id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
  ]);
  const needsGroup = !!membership && !membership.practical_group_id && (groups?.length ?? 0) > 0;

  const firstName = profile?.display_name || profile?.full_name.split(" ")[0] || "";

  return (
    <div className="flex flex-col gap-4">
      <section>
        <p className="text-muted-foreground text-sm">{semester.label}</p>
        <h1 className="text-2xl font-semibold">Olá{firstName ? `, ${firstName}` : ""}!</h1>
      </section>

      {needsGroup ? <CompleteProfileCard groups={groups ?? []} /> : null}

      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <CalendarDays className="size-4" aria-hidden /> Próximos eventos
          </CardTitle>
          <Link href={`/${semester.code}/calendario`} className="text-primary text-sm">
            Ver agenda
          </Link>
        </CardHeader>
        <CardContent>
          {events && events.length > 0 ? (
            <ul className="divide-y">
              {events.map((e) => (
                <li key={e.id} className="flex items-start justify-between gap-3 py-2">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{e.title}</p>
                    <p className="text-muted-foreground text-sm">
                      {formatDateTime(e.starts_at, e.all_day)}
                      {e.location ? ` · ${e.location}` : ""}
                    </p>
                  </div>
                  <Badge variant={e.kind === "prova" ? "destructive" : "secondary"}>{EVENT_LABEL[e.kind]}</Badge>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="Nada marcado por enquanto" />
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <Megaphone className="size-4" aria-hidden /> Últimos avisos
          </CardTitle>
          <Link href={`/${semester.code}/avisos`} className="text-primary text-sm">
            Ver todos
          </Link>
        </CardHeader>
        <CardContent>
          {announcements && announcements.length > 0 ? (
            <ul className="divide-y">
              {announcements.map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-3 py-2">
                  <Link href={`/${semester.code}/avisos/${a.id}`} className="min-w-0 truncate font-medium">
                    {a.title}
                  </Link>
                  {a.is_urgent ? <Badge variant="destructive">Urgente</Badge> : a.is_official ? <Badge>Oficial</Badge> : null}
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="Nenhum aviso publicado ainda" />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
