import Link from "next/link";
import { notFound } from "next/navigation";
import { CircleUser, Shield } from "lucide-react";

import { Wordmark } from "@/components/brand/monogram";
import { BottomNav } from "@/components/layout/bottom-nav";
import { SemesterSwitcher } from "@/components/layout/semester-switcher";
import { isStaff, requireStudent } from "@/lib/auth/guards";
import { publicEnv } from "@/lib/env";
import { getSemesterByCode, listSemesters } from "@/lib/semesters";

const iconLink =
  "text-foreground/80 hover:bg-accent hover:text-foreground grid size-11 place-items-center rounded-full transition-colors focus-visible:ring-ring/40 outline-none focus-visible:ring-[3px]";

export default async function SemesterLayout({ children, params }: LayoutProps<"/[semestre]">) {
  const { semestre } = await params;
  const semester = await getSemesterByCode(semestre);
  if (!semester) notFound();

  const [profile, semesters] = await Promise.all([requireStudent(), listSemesters()]);

  return (
    <div className="flex min-h-dvh flex-col">
      <header
        style={{ viewTransitionName: "site-header" }}
        className="bg-background/85 supports-backdrop-filter:bg-background/70 sticky top-0 z-40 border-b border-border/70 backdrop-blur-md backdrop-saturate-150 pt-safe px-safe"
      >
        <div className="mx-auto flex h-16 max-w-2xl items-center justify-between gap-2">
          <Link
            href={`/${semester.code}`}
            className="-ml-1 flex min-h-11 min-w-0 items-center rounded-full pr-2 pl-1 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40"
          >
            <Wordmark name={publicEnv.NEXT_PUBLIC_APP_NAME} />
          </Link>
          <div className="-mr-1.5 flex items-center">
            {isStaff(profile) ? (
              <Link href="/admin" className={iconLink} aria-label="Painel do delegado">
                <Shield className="size-5" strokeWidth={1.75} aria-hidden />
              </Link>
            ) : null}
            <SemesterSwitcher current={semester} semesters={semesters} />
            <Link href="/perfil" className={iconLink} aria-label="Meu perfil">
              <CircleUser className="size-5.5" strokeWidth={1.75} aria-hidden />
            </Link>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-2xl flex-1 px-safe pt-5 pb-[calc(6.5rem+env(safe-area-inset-bottom))]">
        {children}
      </main>
      <BottomNav semesterCode={semester.code} />
    </div>
  );
}
