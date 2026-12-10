import Link from "next/link";
import { notFound } from "next/navigation";
import { Shield } from "lucide-react";

import { Wordmark } from "@/components/brand/monogram";
import { BottomNav } from "@/components/layout/bottom-nav";
import { getMyAvatarUrl } from "@/components/layout/my-avatar";
import { ProfileButton } from "@/components/layout/profile-button";
import { SemesterSwitcher } from "@/components/layout/semester-switcher";
import { Toaster } from "@/components/ui/toaster";
import { isStaff, requireStudent } from "@/lib/auth/guards";
import { publicEnv } from "@/lib/env";
import { getSemesterByCode, listSemesters } from "@/lib/semesters";

const iconLink =
  "text-foreground/75 hover:bg-accent hover:text-foreground grid size-11 place-items-center rounded-full transition-colors focus-visible:ring-ring/40 outline-none focus-visible:ring-[3px]";

export default async function SemesterLayout({ children, params }: LayoutProps<"/[semestre]">) {
  const { semestre } = await params;
  const semester = await getSemesterByCode(semestre);
  if (!semester) notFound();

  const [profile, semesters] = await Promise.all([requireStudent(), listSemesters()]);
  const avatarUrl = await getMyAvatarUrl(profile.avatar_path);
  const base = `/${semester.code}`;

  return (
    <div className="flex min-h-dvh flex-col">
      {/* Vidro fosco que "aparece" ao rolar (ver .app-header em globals.css). */}
      <header
        style={{ viewTransitionName: "site-header" }}
        className="app-header glass sticky top-0 z-40 border-b pt-safe px-safe"
      >
        <div className="mx-auto flex h-14 max-w-2xl items-center justify-between gap-2">
          <Link
            href={base}
            className="-ml-1 flex min-h-11 min-w-0 items-center rounded-full pr-2 pl-1 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40"
          >
            <Wordmark name={publicEnv.NEXT_PUBLIC_APP_NAME} />
          </Link>
          <div className="-mr-1.5 flex items-center">
            {isStaff(profile) ? (
              <Link href="/admin" className={iconLink} aria-label="Painel do delegado">
                <Shield className="size-5" strokeWidth={1.9} aria-hidden />
              </Link>
            ) : null}
            <SemesterSwitcher current={semester} semesters={semesters} />
            <ProfileButton name={profile.full_name} src={avatarUrl} homeHref={base} />
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-2xl flex-1 px-safe pt-4 pb-[calc(6rem+env(safe-area-inset-bottom))]">
        {children}
      </main>
      <BottomNav semesterCode={semester.code} />
      <Toaster />
    </div>
  );
}
