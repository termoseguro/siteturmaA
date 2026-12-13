import Link from "next/link";
import { ChevronLeft } from "lucide-react";

import { AdminNav } from "@/components/admin/admin-nav";
import { CommandMenu } from "@/components/admin/command-menu";
import { Toaster } from "@/components/ui/toaster";
import { requireStaff } from "@/lib/auth/guards";
import { getActiveSemester } from "@/lib/semesters";
import { createClient } from "@/lib/supabase/server";

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const staff = await requireStaff();
  const supabase = await createClient();
  const [semester, { count: pending }, { count: openQuestions }, { count: newFeedback }, { count: newSuggestions }, { count: newMaterials }, { count: pendingTeachers }, { count: newPhotos }] = await Promise.all([
    getActiveSemester(),
    supabase
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("status", "pending")
      .not("consent_at", "is", null),
    supabase.from("delegate_questions").select("id", { count: "exact", head: true }).eq("status", "open"),
    supabase.from("feedback_tickets").select("id", { count: "exact", head: true }).eq("status", "new"),
    supabase
      .from("meeting_agenda_items")
      .select("id, meeting:meetings!inner(status)", { count: "exact", head: true })
      .eq("status", "sugerido")
      .eq("meeting.status", "agendada"),
    supabase.from("materials").select("id", { count: "exact", head: true }).eq("status", "pendente"),
    supabase
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("role", "teacher")
      .eq("status", "pending"),
    supabase.from("album_photos").select("id", { count: "exact", head: true }).eq("status", "pendente"),
  ]);
  const firstName = staff.display_name || staff.full_name.split(" ")[0];

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="glass sticky top-0 z-40 border-b border-border/60 pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex max-w-4xl items-center gap-2 px-4 pt-2.5 pb-1.5">
          <Link
            href="/"
            className="hover:bg-accent text-primary focus-visible:ring-ring/40 -ml-2 grid size-11 shrink-0 place-items-center rounded-full transition-colors outline-none focus-visible:ring-[3px]"
            aria-label="Voltar ao portal"
          >
            <ChevronLeft className="size-6" aria-hidden />
          </Link>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[1.15rem] leading-tight font-extrabold tracking-[-0.025em]">Sala do delegado</p>
            <p className="text-muted-foreground truncate text-[0.8rem]">
              {semester ? semester.label : "Sem semestre ativo"}
              <span className="hidden sm:inline">, olá {firstName}</span>
            </p>
          </div>
          <CommandMenu />
        </div>
        <AdminNav
          pendingCount={pending ?? 0}
          inboxCount={(openQuestions ?? 0) + (newFeedback ?? 0)}
          review={{ reunioes: newSuggestions ?? 0, materiais: newMaterials ?? 0, fotos: newPhotos ?? 0 }}
          teacherCount={pendingTeachers ?? 0}
        />
      </header>
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 pt-6 pb-16">{children}</main>
      <Toaster />
    </div>
  );
}
