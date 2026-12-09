import type { Metadata } from "next";

import { EmptyState } from "@/components/common/empty-state";
import { SubmitButton } from "@/components/forms/submit-button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate } from "@/lib/dates";
import { getActiveSemester } from "@/lib/semesters";
import { createClient } from "@/lib/supabase/server";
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
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle>Novo convite</CardTitle>
          <p className="text-muted-foreground text-sm">
            Quem se cadastra com o código entra direto, sem esperar aprovação. Mande no grupo da turma e revogue
            depois que todos entrarem.
          </p>
        </CardHeader>
        <CardContent>
          <CreateInviteForm semesterId={semester.id} groups={groups ?? []} />
        </CardContent>
      </Card>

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
                <Card className="py-3">
                  <CardContent className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-mono text-lg font-semibold tracking-wider">{i.code}</p>
                      <p className="text-muted-foreground text-xs">
                        {i.uses}
                        {i.max_uses ? `/${i.max_uses}` : ""} usos
                        {i.practical_groups?.name ? ` · ${i.practical_groups.name}` : ""}
                        {i.expires_at ? ` · até ${formatDate(i.expires_at)}` : ""}
                        {!i.auto_approve ? " · precisa de aprovação" : ""}
                      </p>
                    </div>
                    {active ? (
                      <form action={revokeInvite}>
                        <input type="hidden" name="invite_id" value={i.id} />
                        <SubmitButton size="sm" variant="outline">
                          Revogar
                        </SubmitButton>
                      </form>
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
