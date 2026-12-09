import type { Metadata } from "next";
import Link from "next/link";
import { Check, MessageCircle, X } from "lucide-react";

import { EmptyState } from "@/components/common/empty-state";
import { SubmitButton } from "@/components/forms/submit-button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { NativeSelect } from "@/components/ui/native-select";
import { formatDate } from "@/lib/dates";
import { cityLabel } from "@/lib/cities";
import { formatPhone, phoneFlag, whatsappLink } from "@/lib/phone";
import { getActiveSemester } from "@/lib/semesters";
import { signedAvatarUrls } from "@/lib/storage";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { setStudentGroup, setStudentStatus } from "@/server/actions/admin";

export const metadata: Metadata = { title: "Alunos" };

const FILTERS = [
  { value: "pending", label: "Pendentes" },
  { value: "approved", label: "Aprovados" },
  { value: "rejected", label: "Recusados" },
] as const;
type Filter = (typeof FILTERS)[number]["value"];

export default async function AlunosPage({ searchParams }: PageProps<"/admin/alunos">) {
  const params = await searchParams;
  const filter: Filter = FILTERS.some((f) => f.value === params.status) ? (params.status as Filter) : "pending";

  const supabase = await createClient();
  const semester = await getActiveSemester();
  const [{ data: students }, { data: groups }] = await Promise.all([
    supabase
      .from("profiles")
      .select(
        "id, full_name, display_name, avatar_path, status, role, created_at, city, carpool, student_private(phone_e164, email), semester_members(semester_id, practical_group_id)",
      )
      .eq("status", filter === "rejected" ? "rejected" : filter)
      .not("consent_at", "is", null)
      .order(filter === "pending" ? "created_at" : "full_name", { ascending: filter !== "pending" }),
    semester
      ? supabase.from("practical_groups").select("id, name").eq("semester_id", semester.id).order("sort_order")
      : Promise.resolve({ data: [] as { id: string; name: string }[] }),
  ]);

  const urls = await signedAvatarUrls((students ?? []).map((s) => s.avatar_path));
  const groupName = new Map((groups ?? []).map((g) => [g.id, g.name]));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-2">
        {FILTERS.map((f) => (
          <Link
            key={f.value}
            href={`/admin/alunos?status=${f.value}`}
            className={cn(
              "rounded-full border px-3 py-1 text-sm",
              f.value === filter ? "bg-primary text-primary-foreground border-primary" : "text-muted-foreground",
            )}
          >
            {f.label}
          </Link>
        ))}
      </div>

      {!students || students.length === 0 ? (
        <EmptyState title={filter === "pending" ? "Nenhum cadastro esperando aprovação" : "Ninguém aqui ainda"} />
      ) : (
        <ul className="flex flex-col gap-3">
          {students.map((s) => {
            const priv = Array.isArray(s.student_private) ? s.student_private[0] : s.student_private;
            const membership = semester ? s.semester_members.find((m) => m.semester_id === semester.id) : undefined;
            const avatar = s.avatar_path ? urls[s.avatar_path] : undefined;
            return (
              <li key={s.id}>
                <Card className="py-4">
                  <CardContent className="flex flex-col gap-3">
                    <div className="flex items-center gap-3">
                      <div className="bg-muted size-12 shrink-0 overflow-hidden rounded-full border">
                        {/* eslint-disable-next-line @next/next/no-img-element -- URL assinada temporária */}
                        {avatar ? <img src={avatar} alt="" className="size-full object-cover" /> : null}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">
                          {s.full_name}
                          {s.role !== "student" ? <Badge className="ml-2">{s.role === "delegate" ? "Delegado" : "Admin"}</Badge> : null}
                        </p>
                        <p className="text-muted-foreground truncate text-sm">
                          {membership?.practical_group_id ? groupName.get(membership.practical_group_id) : "Sem grupo"} ·{" "}
                          {priv?.email}
                        </p>
                        <p className="text-muted-foreground text-xs">
                          {priv?.phone_e164 ? `${phoneFlag(priv.phone_e164)} ${formatPhone(priv.phone_e164)} · ` : ""}
                          {s.city ? `${cityLabel(s.city)}${s.carpool ? " (carona)" : ""} · ` : ""}
                          Cadastro em {formatDate(s.created_at)}
                        </p>
                      </div>
                      {priv?.phone_e164 ? (
                        <a
                          href={whatsappLink(priv.phone_e164)}
                          target="_blank"
                          rel="noreferrer"
                          className="hover:bg-accent rounded-md p-2"
                          aria-label={`WhatsApp ${formatPhone(priv.phone_e164)}`}
                        >
                          <MessageCircle className="size-5" aria-hidden />
                        </a>
                      ) : null}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {filter !== "approved" ? (
                        <form action={setStudentStatus}>
                          <input type="hidden" name="student_id" value={s.id} />
                          <input type="hidden" name="status" value="approved" />
                          <SubmitButton size="sm">
                            <Check aria-hidden /> Aprovar
                          </SubmitButton>
                        </form>
                      ) : null}
                      {filter === "pending" ? (
                        <form action={setStudentStatus}>
                          <input type="hidden" name="student_id" value={s.id} />
                          <input type="hidden" name="status" value="rejected" />
                          <SubmitButton size="sm" variant="outline">
                            <X aria-hidden /> Recusar
                          </SubmitButton>
                        </form>
                      ) : null}
                      {semester && filter === "approved" ? (
                        <form action={setStudentGroup} className="flex items-center gap-2">
                          <input type="hidden" name="student_id" value={s.id} />
                          <input type="hidden" name="semester_id" value={semester.id} />
                          <NativeSelect
                            name="practical_group_id"
                            defaultValue={membership?.practical_group_id ?? ""}
                            className="h-8 w-auto"
                            aria-label="Grupo prático"
                          >
                            <option value="">Sem grupo</option>
                            {(groups ?? []).map((g) => (
                              <option key={g.id} value={g.id}>
                                {g.name}
                              </option>
                            ))}
                          </NativeSelect>
                          <SubmitButton size="sm" variant="outline">
                            Salvar
                          </SubmitButton>
                        </form>
                      ) : null}
                    </div>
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
