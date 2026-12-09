import { redirect } from "next/navigation";
import { connection } from "next/server";

import { getActiveSemester } from "@/lib/semesters";
import { EmptyState } from "@/components/common/empty-state";

/** "/" leva sempre ao semestre ativo (definido pelo delegado no painel). */
export default async function Home() {
  // Sempre por requisição: o semestre ativo muda pelo painel, sem novo deploy.
  await connection();
  const active = await getActiveSemester();
  if (active) redirect(`/${active.code}`);

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 items-center p-6">
      <EmptyState
        title="Nenhum semestre ativo"
        description="O delegado ainda não definiu o semestre atual. Volte em breve."
      />
    </main>
  );
}
