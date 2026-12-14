"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { toast } from "@/lib/toast";
import { deleteExam } from "@/server/actions/exams";

/** Excluir em dois toques (regra 13 do design): o primeiro arma, o segundo confirma. */
export function DeleteExamButton({ examId }: { examId: string }) {
  const router = useRouter();
  const [armed, setArmed] = useState(false);
  const [pending, start] = useTransition();

  function onClick() {
    if (!armed) {
      setArmed(true);
      return;
    }
    start(async () => {
      const r = await deleteExam(examId);
      if (r.ok) {
        toast.success(r.message ?? "Prova excluída.");
        router.push("/admin/provas");
      } else {
        toast.error(r.message ?? "Não foi possível excluir.");
        setArmed(false);
      }
    });
  }

  return (
    <Button type="button" variant={armed ? "destructive" : "ghost"} size="sm" disabled={pending} onClick={onClick} onBlur={() => setArmed(false)}>
      <Trash2 aria-hidden />
      {armed ? "Toque de novo para excluir" : "Excluir prova"}
    </Button>
  );
}
