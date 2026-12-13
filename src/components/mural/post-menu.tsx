"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Flag, Loader2, MoreHorizontal, Trash2 } from "lucide-react";

import { ReportForm } from "@/components/classifieds/report-form";
import { Button } from "@/components/ui/button";
import { toast } from "@/lib/toast";
import { deletePost } from "@/server/actions/mural";

/** "…" do post: apagar (meu) ou denunciar (de colega). */
export function PostMenu({ postId, own, afterDeleteHref }: { postId: string; own: boolean; afterDeleteHref?: string }) {
  const router = useRouter();
  const [mode, setMode] = useState<"closed" | "menu" | "confirm" | "report">("closed");
  const [pending, startTransition] = useTransition();

  if (mode === "report") {
    return (
      <div className="col-span-full mt-2">
        <ReportForm id={postId} kind="post" startOpen onCancel={() => setMode("closed")} />
      </div>
    );
  }

  if (mode === "confirm") {
    return (
      <div className="flex items-center gap-1.5">
        <Button
          size="sm"
          variant="destructive"
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              const res = await deletePost(postId);
              if (!res.ok) toast.error(res.message ?? "Não foi possível concluir. Confira sua internet e tente de novo.");
              else {
                toast.success(res.message ?? "Apagado.");
                if (afterDeleteHref) router.push(afterDeleteHref);
              }
            })
          }
        >
          {pending ? <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden /> : <Trash2 aria-hidden />}
          Apagar
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setMode("closed")}>
          Voltar
        </Button>
      </div>
    );
  }

  if (mode === "menu") {
    return (
      <div className="flex items-center gap-1">
        {own ? (
          <Button size="sm" variant="ghost" className="text-destructive" onClick={() => setMode("confirm")}>
            <Trash2 aria-hidden /> Apagar
          </Button>
        ) : (
          <Button size="sm" variant="ghost" onClick={() => setMode("report")}>
            <Flag aria-hidden /> Denunciar
          </Button>
        )}
        <Button size="sm" variant="ghost" onClick={() => setMode("closed")}>
          Fechar
        </Button>
      </div>
    );
  }

  return (
    <Button size="icon" variant="ghost" className="text-muted-foreground -mr-2" aria-label="Mais opções" onClick={() => setMode("menu")}>
      <MoreHorizontal aria-hidden />
    </Button>
  );
}
