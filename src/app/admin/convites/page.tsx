import type { Metadata } from "next";
import { Ticket } from "lucide-react";

import { CopyButton } from "@/components/admin/copy-button";
import { SectionHeading } from "@/components/brand/section-heading";
import { EmptyState } from "@/components/common/empty-state";
import { SubmitButton } from "@/components/forms/submit-button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { List } from "@/components/ui/list";
import { formatDate } from "@/lib/dates";
import { publicEnv } from "@/lib/env";
import { getActiveSemester } from "@/lib/semesters";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { revokeInvite } from "@/server/actions/admin";
import { CreateInviteForm } from "./create-invite-form";

export const metadata: Metadata = { title: "Convites" };

export default async function ConvitesPage() {
  const semester = await getActiveSemester();
  if (!semester) return <EmptyState title="Ative um semestre antes de criar convites" />;

  const supabase = await createClient();
  const [{ data: invites }, { data: groups }] = await Promise.all([
    supabase
      .from("invite_codes")
      .select("id, code, uses, max_uses, expires_at, revoked_at, auto_approve, practical_groups(name)")
      .eq("semester_id", semester.id)
      .order("created_at", { ascending: false }),
    supabase.from("practical_groups").select("id, name").eq("semester_id", semester.id).order("sort_order"),
  ]);

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-1">
        <h1 className="text-[1.75rem] leading-[1.15] font-extrabold tracking-[-0.03em]">Convites</h1>
        <p className="text-muted-foreground max-w-prose text-[0.95rem] text-pretty">
          Quem se cadastra com o código entra direto, sem esperar aprovação. Mande no grupo da turma e revogue
          depois que todos entrarem.
        </p>
      </header>

      <section id="novo-convite" aria-label="Novo convite" className="flex scroll-mt-32 flex-col gap-3">
        <SectionHeading title={`Novo convite para ${semester.label}`} />
        <Card>
          <CardContent>
            <CreateInviteForm semesterId={semester.id} groups={groups ?? []} signupUrl={publicEnv.NEXT_PUBLIC_APP_URL} />
          </CardContent>
        </Card>
      </section>

      <section aria-label="Códigos gerados" className="flex flex-col gap-3">
        <SectionHeading title="Códigos gerados" />
        {(invites ?? []).length === 0 ? (
          <EmptyState title="Nenhum convite criado" icon={<Ticket aria-hidden />} />
        ) : (
          <List>
            {(invites ?? []).map((i) => {
              const expired = i.expires_at ? new Date(i.expires_at) < new Date() : false;
              const full = i.max_uses != null && i.uses >= i.max_uses;
              const active = !i.revoked_at && !expired && !full;
              return (
                <li key={i.id} className="group/li">
                  <div className="flex min-h-16 items-center gap-3 pl-4">
                    <span
                      aria-hidden
                      className={cn(
                        "squircle grid size-9 shrink-0 place-items-center rounded-xl [&_svg]:size-[1.1rem]",
                        active ? "bg-secondary text-primary" : "bg-muted text-muted-foreground",
                      )}
                    >
                      <Ticket />
                    </span>
                    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-2 self-stretch py-3 pr-4 group-not-first/li:border-t">
                      <div className="min-w-0 flex-1">
                        <p
                          className={cn(
                            "font-mono text-base font-bold tracking-[0.1em]",
                            !active && "text-muted-foreground line-through decoration-1",
                          )}
                        >
                          {i.code}
                        </p>
                        <div className="mt-1 flex flex-wrap gap-1.5">
                          <Badge variant="muted" className="tabular-nums">
                            {i.uses}
                            {i.max_uses ? ` de ${i.max_uses}` : ""} {i.uses === 1 && !i.max_uses ? "uso" : "usos"}
                          </Badge>
                          {i.practical_groups?.name ? <Badge variant="secondary">{i.practical_groups.name}</Badge> : null}
                          {i.expires_at ? <Badge variant="muted">Até {formatDate(i.expires_at)}</Badge> : null}
                          {!i.auto_approve ? <Badge variant="warning">Precisa de aprovação</Badge> : null}
                        </div>
                      </div>
                      {active ? (
                        <div className="flex shrink-0 items-center gap-1.5">
                          <CopyButton text={i.code} label="Copiar" toastTitle="Código copiado" variant="ghost" />
                          <form action={revokeInvite}>
                            <input type="hidden" name="invite_id" value={i.id} />
                            <SubmitButton size="sm" variant="outline">
                              Revogar
                            </SubmitButton>
                          </form>
                        </div>
                      ) : (
                        <Badge variant={i.revoked_at ? "danger" : "muted"}>
                          {i.revoked_at ? "Revogado" : expired ? "Expirado" : "Esgotado"}
                        </Badge>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </List>
        )}
      </section>
    </div>
  );
}
