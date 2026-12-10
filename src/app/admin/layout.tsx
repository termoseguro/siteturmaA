import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { AdminNav } from "@/components/admin/admin-nav";
import { CommandMenu } from "@/components/admin/command-menu";
import { Toaster } from "@/components/ui/toaster";
import { requireStaff } from "@/lib/auth/guards";
import { getActiveSemester } from "@/lib/semesters";
import { createClient } from "@/lib/supabase/server";

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const staff = await requireStaff();
  const supabase = await createClient();
  const [semester, { count: pending }] = await Promise.all([
    getActiveSemester(),
    supabase
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("status", "pending")
      .not("consent_at", "is", null),
  ]);
  const firstName = staff.display_name || staff.full_name.split(" ")[0];

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="bg-background/90 sticky top-0 z-40 border-b backdrop-blur">
        <div className="mx-auto flex max-w-4xl items-center gap-3 px-4 pt-3 pb-2">
          <Link
            href="/"
            className="hover:bg-accent text-muted-foreground hover:text-foreground -ml-2 rounded-md p-2"
            aria-label="Voltar ao portal"
          >
            <ArrowLeft className="size-5" aria-hidden />
          </Link>
          <div className="min-w-0 flex-1">
            <p className="text-muted-foreground truncate text-[11px] font-medium tracking-[0.14em] uppercase">
              {semester ? semester.label : "Sem semestre ativo"}
            </p>
            <p className="truncate font-display text-xl leading-tight font-semibold">
              Sala do delegado
              <span className="text-muted-foreground hidden font-sans text-sm font-normal sm:inline">
                {" "}
                · {firstName}
              </span>
            </p>
          </div>
          <CommandMenu />
        </div>
        <AdminNav pendingCount={pending ?? 0} />
      </header>
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 pt-6 pb-16">{children}</main>
      <Toaster />
    </div>
  );
}
