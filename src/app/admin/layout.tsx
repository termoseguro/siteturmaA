import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { AdminNav } from "@/components/admin/admin-nav";
import { requireStaff } from "@/lib/auth/guards";

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  await requireStaff();

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="bg-background/95 sticky top-0 z-40 border-b backdrop-blur">
        <div className="mx-auto flex h-14 max-w-3xl items-center gap-3 px-4">
          <Link href="/" className="hover:bg-accent rounded-md p-2" aria-label="Voltar ao portal">
            <ArrowLeft className="size-5" aria-hidden />
          </Link>
          <span className="font-semibold">Painel do delegado</span>
        </div>
        <AdminNav />
      </header>
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-4">{children}</main>
    </div>
  );
}
