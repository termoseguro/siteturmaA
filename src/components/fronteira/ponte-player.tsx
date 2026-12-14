import { PONTE_CAMERA_CREDIT } from "@/lib/fronteira/ponte";

/**
 * Câmera ao vivo da Ponte da Amizade (Portal da Cidade Foz), tocando dentro do site.
 * O player é da Logicahost; ele mesmo cuida do vídeo e da tela cheia.
 */
export function PontePlayer({ src }: { src: string }) {
  return (
    <figure className="flex flex-col gap-2">
      <div className="squircle shadow-elevated relative aspect-video overflow-hidden rounded-3xl bg-black">
        <iframe
          src={src}
          title="Câmera ao vivo da Ponte da Amizade, sentido Brasil"
          className="absolute inset-0 size-full border-0"
          allow="autoplay; fullscreen; picture-in-picture"
          allowFullScreen
          referrerPolicy="no-referrer-when-downgrade"
        />
        <span className="pointer-events-none absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-black/60 px-2.5 py-1 text-xs font-bold text-white backdrop-blur">
          <span className="relative flex size-2" aria-hidden>
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-red-500 opacity-70 motion-reduce:animate-none" />
            <span className="relative inline-flex size-2 rounded-full bg-red-500" />
          </span>
          AO VIVO
        </span>
      </div>
      <figcaption className="text-muted-foreground flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-1 text-xs">
        <span>Ponte da Amizade, sentido Brasil · imagens do {PONTE_CAMERA_CREDIT}</span>
        <a href={src} target="_blank" rel="noopener noreferrer" className="text-primary font-semibold underline-offset-4 hover:underline">
          Não carregou? Abrir a câmera
        </a>
      </figcaption>
    </figure>
  );
}
