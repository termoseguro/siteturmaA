"use client";

import { useState, useTransition } from "react";
import { Ban, Check, CheckCheck } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { reviewPhotos } from "@/server/actions/photos";

export type PendingPhoto = { id: string; thumbUrl: string | null; fullUrl: string | null; author: string | null };

/**
 * Fotos enviadas pela turma esperando a representação: toque para marcar, depois
 * publique ou recuse (com motivo) as marcadas, ou publique todas de uma vez.
 */
export function PendingPhotos({ photos }: { photos: PendingPhoto[] }) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [declining, setDeclining] = useState(false);
  const [note, setNote] = useState("");
  const [pending, start] = useTransition();

  const toggle = (id: string) =>
    setSelected((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  function review(ids: string[], status: "publicado" | "recusado") {
    start(async () => {
      const res = await reviewPhotos(ids, status, note);
      if (res.ok) {
        toast.success(res.message ?? "Feito.");
        setSelected(new Set());
        setDeclining(false);
        setNote("");
      } else toast.error(res.message ?? "Não deu certo.");
    });
  }

  const ids = [...selected];
  return (
    <div className="flex flex-col gap-3" aria-busy={pending || undefined}>
      <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {photos.map((p) => {
          const on = selected.has(p.id);
          return (
            <li key={p.id} className="flex flex-col gap-1">
              <button
                type="button"
                aria-pressed={on}
                onClick={() => toggle(p.id)}
                className={cn(
                  "bg-muted focus-visible:ring-ring/40 relative aspect-square overflow-hidden rounded-xl outline-none focus-visible:ring-[3px]",
                  on && "ring-primary ring-[3px] ring-offset-2 ring-offset-background",
                )}
                aria-label={`Marcar foto${p.author ? ` de ${p.author}` : ""}`}
              >
                {p.thumbUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element -- URL temporária do Storage
                  <img src={p.thumbUrl} alt="" loading="lazy" className="size-full object-cover" />
                ) : null}
                {on ? (
                  <span className="bg-primary text-primary-foreground absolute top-1.5 right-1.5 grid size-6 place-items-center rounded-full shadow-card">
                    <Check className="size-4" aria-hidden />
                  </span>
                ) : null}
              </button>
              <span className="flex items-center justify-between gap-1 px-0.5 text-xs">
                <span className="text-muted-foreground truncate">{p.author ?? "Aluno"}</span>
                {p.fullUrl ? (
                  <a href={p.fullUrl} target="_blank" rel="noopener noreferrer" className="text-primary shrink-0 font-semibold hover:underline">
                    Ampliar
                  </a>
                ) : null}
              </span>
            </li>
          );
        })}
      </ul>

      {declining ? (
        <div className="flex flex-col gap-2">
          <label htmlFor="motivo-fotos" className="text-sm font-semibold">
            Motivo (quem enviou vê)
          </label>
          <Input
            id="motivo-fotos"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={500}
            placeholder="Ex.: foto tremida, alguém pediu para não aparecer"
          />
          <div className="flex gap-1.5">
            <Button size="sm" variant="destructive" disabled={pending || ids.length === 0} onClick={() => review(ids, "recusado")}>
              <Ban aria-hidden /> Recusar {ids.length > 1 ? `${ids.length} fotos` : "foto"}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setDeclining(false)}>
              Voltar
            </Button>
          </div>
        </div>
      ) : (
        <div className="-ml-2 flex flex-wrap gap-1">
          {ids.length > 0 ? (
            <>
              <Button size="sm" disabled={pending} onClick={() => review(ids, "publicado")}>
                <Check aria-hidden /> Publicar {ids.length > 1 ? `${ids.length} marcadas` : "marcada"}
              </Button>
              <Button size="sm" variant="ghost" disabled={pending} onClick={() => setDeclining(true)}>
                <Ban aria-hidden /> Recusar
              </Button>
            </>
          ) : (
            <Button size="sm" variant="outline" disabled={pending} onClick={() => review(photos.map((p) => p.id), "publicado")}>
              <CheckCheck aria-hidden /> Publicar todas ({photos.length})
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
