import { ExternalLink, VideoOff } from "lucide-react";

import { Button } from "@/components/ui/button";
import { PONTE_CHANNEL, ponteEmbedUrl, type PonteLive } from "@/lib/fronteira/ponte";

/**
 * Player da câmera da Ponte da Amizade, já tocando e sem som.
 * Quando nenhuma live está no ar, mostra um aviso no lugar do player (nada de tela preta).
 */
export function PontePlayer({ live }: { live: PonteLive }) {
  if (!live) {
    return (
      <div className="squircle flex aspect-video flex-col items-center justify-center gap-3 rounded-3xl bg-[oklch(0.2_0.03_282)] p-6 text-center text-white">
        <span className="grid size-12 place-items-center rounded-full bg-white/12">
          <VideoOff className="size-6" aria-hidden />
        </span>
        <p className="text-base font-bold">A câmera está fora do ar agora</p>
        <p className="max-w-xs text-sm text-white/80 text-pretty">
          A transmissão costuma voltar sozinha. Tente de novo daqui a pouco.
        </p>
        <Button asChild variant="secondary" size="sm">
          <a href={PONTE_CHANNEL.liveUrl} target="_blank" rel="noopener noreferrer">
            <ExternalLink aria-hidden /> Ver no YouTube
          </a>
        </Button>
      </div>
    );
  }

  return (
    <div className="squircle shadow-elevated relative aspect-video overflow-hidden rounded-3xl bg-black">
      <iframe
        src={ponteEmbedUrl(live.videoId)}
        title="Câmera ao vivo da Ponte da Amizade"
        className="absolute inset-0 size-full border-0"
        allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
        allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin"
      />
    </div>
  );
}
