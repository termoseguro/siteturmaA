import type { Metadata } from "next";

import { EmptyState } from "@/components/common/empty-state";
import { SubmitButton } from "@/components/forms/submit-button";
import { Badge } from "@/components/ui/badge";
import { CopyButton } from "@/components/admin/copy-button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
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
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-1">
        <h1 className="font-display text-2xl font-semibold tracking-tight">Convites</h1>
        <p className="text-muted-foreground text-sm">
          Quem se cadastra com o código entra direto, sem esperar aprovação. Mande no grupo da turma e revogue
          depois que todos entrarem.
        </p>
      </header>

      <Card id="novo-convite" className="scroll-mt-32">
        <CardHeader>
          <p className="text-muted-foreground text-xs font-medium tracking-[0.14em] uppercase">{semester.label}</p>
          <h2 className="font-display text-lg font-semibold">Novo convite</h2>
        </CardHeader>
        <CardContent>
          <CreateInviteForm semesterId={semester.id} groups={groups ?? []} signupUrl={publicEnv.NEXT_PUBLIC_APP_URL} />
        </CardContent>
      </Card>

      {(invites ?? []).length > 0 ? (
        <h2 className="text-muted-foreground -mb-2 text-xs font-medium tracking-[0.14em] uppercase">Códigos gerados</h2>
      ) : null}

      {(invites ?? []).length === 0 ? (
        <EmptyState title="Nenhum convite criado" />
      ) : (
        <ul className="flex flex-col gap-2">
          {(invites ?? []).map((i) => {
            const expired = i.expires_at ? new Date(i.expires_at) < new Date() : false;
            const full = i.max_uses != null && i.uses >= i.max_uses;
            const active = !i.revoked_at && !expired && !full;
            return (
              <li key={i.id}>
                <Card className={cn("py-3", !active && "bg-muted/40 shadow-none")}>
                  <CardContent className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p
                        className={cn(
                          "font-mono text-lg font-semibold tracking-[0.18em]",
                          !active && "text-muted-foreground line-through decoration-1",
                        )}
                      >
                        {i.code}
                      </p>
                      <p className="text-muted-foreground text-xs">
                        {i.uses}
                        {i.max_uses ? `/${i.max_uses}` : ""} usos
                        {i.practical_groups?.name ? ` · ${i.practical_groups.name}` : ""}
                        {i.expires_at ? ` · até ${formatDate(i.expires_at)}` : ""}
                        {!i.auto_approve ? " · precisa de aprovação" : ""}
                      </p>
                    </div>
                    {active ? (
                      <div className="flex shrink-0 items-center gap-2">
                      <CopyButton text={i.code} label="Copiar" toastTitle="Código copiado" variant="ghost" />
                      <form action={revokeInvite}>
                        <input type="hidden" name="invite_id" value={i.id} />
                        <SubmitButton size="sm" variant="outline">
                          Revogar
                        </SubmitButton>
                      </form>
                      </div>
                    ) : (
                      <Badge variant="secondary">{i.revoked_at ? "Revogado" : expired ? "Expirado" : "Esgotado"}</Badge>
                    )}
                  </CardContent>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
