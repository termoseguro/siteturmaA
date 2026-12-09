import { redirect } from "next/navigation";
import { connection } from "next/server";
import { BookOpen } from "lucide-react";

import { Wordmark } from "@/components/brand/monogram";
import { EmptyState } from "@/components/common/empty-state";
import { publicEnv } from "@/lib/env";
import { getActiveSemester } from "@/lib/semesters";

/** "/" leva sempre ao semestre ativo (definido pelo delegado no painel). */
export default async function Home() {
  // Sempre por requisição: o semestre ativo muda pelo painel, sem novo deploy.
  await connection();
  const active = await getActiveSemester();
  if (active) redirect(`/${active.code}`);

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-6 px-safe py-12 pt-[max(3rem,env(safe-area-inset-top))]">
      <Wordmark name={publicEnv.NEXT_PUBLIC_APP_NAME} />
      <EmptyState
        icon={<BookOpen aria-hidden />}
        title="Nenhum semestre ativo"
        description="O delegado ainda não abriu a próxima página do anuário. Volte em breve."
      />
    </main>
  );
}
