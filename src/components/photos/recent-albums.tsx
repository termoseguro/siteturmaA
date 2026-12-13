import { Images } from "lucide-react";

import { SectionHeading } from "@/components/brand/section-heading";
import { AlbumCard } from "@/components/photos/album-card";
import { listAlbums } from "@/lib/albums";

/** Bloco da home: os álbuns mais recentes, em fileira que rola para o lado. Some sem álbuns. */
export async function RecentAlbums({ base }: { base: string }) {
  const albums = await listAlbums({ limit: 6 });
  if (albums.length === 0) return null;
  return (
    <section className="flex flex-col gap-3">
      <SectionHeading title="Fotos da turma" icon={<Images aria-hidden />} href={`${base}/fotos`} linkLabel="Ver álbuns" />
      <ul className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
        {albums.map((a) => (
          <li key={a.id} className="w-[42%] shrink-0 snap-start sm:w-44">
            <AlbumCard album={a} href={`${base}/fotos/${a.id}`} variant="small" />
          </li>
        ))}
      </ul>
    </section>
  );
}
