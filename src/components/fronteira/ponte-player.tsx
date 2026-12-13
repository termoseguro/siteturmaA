"use client";

import { useState } from "react";
import { ExternalLink, Play } from "lucide-react";

import { Button } from "@/components/ui/button";
import { PONTE_CAM, PONTE_EMBED_URL } from "@/lib/fronteira/ponte";

/**
 * Câmera da Ponte da Amizade. O player do YouTube só carrega quando a pessoa toca
 * em "Assistir" (não gasta dados nem chama o YouTube para quem só abriu a página).
 */
export function PontePlayer() {
  const [playing, setPlaying] = useState(false);

  return (
    <div className="flex flex-col gap-3">
      <div className="squircle relative aspect-video overflow-hidden rounded-3xl bg-[oklch(0.2_0.03_282)] shadow-card">
        {playing ? (
          <iframe
            src={PONTE_EMBED_URL}
            title="Câmera ao vivo da Ponte da Amizade"
            className="absolute inset-0 size-full border-0"
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />
        ) : (
          <button
            type="button"
            onClick={() => setPlaying(true)}
            className="focus-visible:ring-ring/40 absolute inset-0 flex flex-col items-center justify-center gap-3 text-white outline-none focus-visible:ring-[3px]"
          >
            <span className="bg-brand shadow-glow pressable grid size-16 place-items-center rounded-full">
              <Play className="size-7 translate-x-0.5 fill-current" aria-hidden />
            </span>
            <span className="text-base font-bold">Assistir ao vivo</span>
            <span className="text-xs text-white/75">Abre o player do YouTube, sem som</span>
          </button>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <p className="text-muted-foreground text-xs text-pretty">
          Transmissão do canal {PONTE_CAM.channelName}, no YouTube. Não é oficial e pode sair do ar.
        </p>
        <Button asChild variant="outline" size="sm">
          <a href={PONTE_CAM.watchUrl} target="_blank" rel="noopener noreferrer">
            <ExternalLink aria-hidden /> Abrir no YouTube
          </a>
        </Button>
      </div>
    </div>
  );
}
