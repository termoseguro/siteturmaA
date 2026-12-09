import Link from "next/link";
import { notFound } from "next/navigation";
import { CircleUser, Shield } from "lucide-react";

import { BottomNav } from "@/components/layout/bottom-nav";
import { SemesterSwitcher } from "@/components/layout/semester-switcher";
import { isStaff, requireStudent } from "@/lib/auth/guards";
import { publicEnv } from "@/lib/env";
import { getSemesterByCode, listSemesters } from "@/lib/semesters";

export default async function SemesterLayout({ children, params }: LayoutProps<"/[semestre]">) {
  const { semestre } = await params;
  const semester = await getSemesterByCode(semestre);
  if (!semester) notFound();

  const [profile, semesters] = await Promise.all([requireStudent(), listSemesters()]);

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="bg-background/95 sticky top-0 z-40 border-b backdrop-blur">
        <div className="mx-auto flex h-14 max-w-2xl items-center justify-between gap-2 px-4">
          <Link href={`/${semester.code}`} className="truncate font-semibold">
            {publicEnv.NEXT_PUBLIC_APP_NAME}
          </Link>
          <div className="flex items-center gap-1">
            {isStaff(profile) ? (
              <Link href="/admin" className="hover:bg-accent rounded-md p-2" aria-label="Painel do delegado">
                <Shield className="size-5" aria-hidden />
              </Link>
            ) : null}
            <SemesterSwitcher current={semester} semesters={semesters} />
            <Link href="/perfil" className="hover:bg-accent rounded-md p-2" aria-label="Meu perfil">
              <CircleUser className="size-5" aria-hidden />
            </Link>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 pt-4 pb-24">{children}</main>
      <BottomNav semesterCode={semester.code} />
    </div>
  );
}
