import type { Metadata } from "next";
import { Images } from "lucide-react";

import { PageHeader } from "@/components/brand/page-header";
import { PageTransition } from "@/components/brand/page-transition";
import { EmptyState } from "@/components/common/empty-state";
import { AlbumCard } from "@/components/photos/album-card";
import { NewAlbum } from "@/components/photos/album-form";
import { listAlbums } from "@/lib/albums";
import { getCurrentProfile, isStaff } from "@/lib/auth/guards";
import { getSemesterByCode } from "@/lib/semesters";

export const metadata: Metadata = { title: "Fotos da turma" };

const yearOf = (ymd: string) => ymd.slice(0, 4);

export default async function FotosPage({ params }: PageProps<"/[semestre]/fotos">) {
  const { semestre } = await params;
  const semester = (await getSemesterByCode(semestre))!;
  const me = (await getCurrentProfile())!;
  const staff = isStaff(me);
  const albums = await listAlbums({ cover: "full" });

  // Agrupa por ano do evento: a linha do tempo da turma.
  const years: { year: string; items: typeof albums }[] = [];
  for (const a of albums) {
    const y = yearOf(a.event_date);
    const last = years.at(-1);
    if (last?.year === y) last.items.push(a);
    else years.push({ year: y, items: [a] });
  }

  return (
    <PageTransition>
      <div className="flex flex-col gap-6">
        <PageHeader
          title="Fotos da turma"
          description="Os dias que a gente vai querer lembrar, organizados em álbuns. Só a turma vê."
        />

        {staff ? <NewAlbum semesterId={semester.id} /> : null}

        {years.length > 0 ? (
          years.map((y) => (
            <section key={y.year} aria-labelledby={`ano-${y.year}`} className="flex flex-col gap-4">
              {years.length > 1 ? (
                <h2 id={`ano-${y.year}`} data-numeric className="px-1 text-xl leading-tight font-bold tracking-[-0.02em]">
                  {y.year}
                </h2>
              ) : (
                <h2 id={`ano-${y.year}`} className="sr-only">
                  Álbuns de {y.year}
                </h2>
              )}
              <ul className="grid gap-x-4 gap-y-7 sm:grid-cols-2">
                {y.items.map((a) => (
                  <li key={a.id}>
                    <AlbumCard album={a} href={`/${semestre}/fotos/${a.id}`} />
                  </li>
                ))}
              </ul>
            </section>
          ))
        ) : (
          <EmptyState
            icon={<Images aria-hidden />}
            title="Nenhum álbum ainda"
            description={
              staff
                ? "Crie o primeiro álbum, de uma festa, aula prática ou do jaleco, e chame a turma para mandar as fotos."
                : "Quando a representação criar o primeiro álbum, você vai poder mandar suas fotos por aqui."
            }
          />
        )}
      </div>
    </PageTransition>
  );
}
