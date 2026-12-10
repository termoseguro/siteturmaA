"use client";

import { useTransition } from "react";
import { Eye, EyeOff, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { toast } from "@/lib/toast";
import { moderateClassified } from "@/server/actions/classifieds";
import { moderatePost } from "@/server/actions/mural";

export function ModerationActions({
  id,
  hidden,
  target = "classified",
}: {
  id: string;
  hidden: boolean;
  target?: "classified" | "post";
}) {
  const [pending, startTransition] = useTransition();
  return (
    <Button
      size="sm"
      variant={hidden ? "outline" : "destructive"}
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const res = target === "post" ? await moderatePost(id, !hidden) : await moderateClassified(id, !hidden);
          if (res.ok) toast.success(res.message ?? "Feito.");
          else toast.error(res.message ?? "Não deu certo.");
        })
      }
    >
      {pending ? <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden /> : hidden ? <Eye aria-hidden /> : <EyeOff aria-hidden />}
      {hidden ? "Voltar ao ar" : "Ocultar"}
    </Button>
  );
}
