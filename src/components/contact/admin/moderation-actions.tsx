"use client";

import { useTransition } from "react";
import { Eye, EyeOff, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { toast } from "@/lib/toast";
import { moderateClassified } from "@/server/actions/classifieds";

export function ModerationActions({ id, hidden }: { id: string; hidden: boolean }) {
  const [pending, startTransition] = useTransition();
  return (
    <Button
      size="sm"
      variant={hidden ? "outline" : "destructive"}
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const res = await moderateClassified(id, !hidden);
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
