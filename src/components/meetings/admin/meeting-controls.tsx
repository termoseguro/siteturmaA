"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Ban, CheckCircle2, Lock, LockOpen, Pencil, RotateCcw, Trash2 } from "lucide-react";

import { type EditableMeeting, MeetingForm } from "@/components/meetings/admin/meeting-form";
import { Button } from "@/components/ui/button";
import { toast } from "@/lib/toast";
import { deleteMeeting, setMeetingStatus, setSuggestionsOpen } from "@/server/actions/meetings";

/** Ações da reunião: editar, abrir/fechar sugestões, marcar realizada/cancelada, excluir. */
export function MeetingControls({ meeting, status }: { meeting: EditableMeeting; status: string }) {
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();

  function run(fn: () => Promise<{ ok?: boolean; message?: string }>, after?: () => void) {
    start(async () => {
      const res = await fn();
      if (res.ok) {
        toast.success(res.message ?? "Feito.");
        after?.();
      } else toast.error(res.message ?? "Não deu certo.");
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-1.5" aria-busy={pending || undefined}>
        <Button size="sm" variant={editing ? "secondary" : "outline"} onClick={() => setEditing((v) => !v)}>
          <Pencil aria-hidden /> {editing ? "Fechar edição" : "Editar dados"}
        </Button>
        {status === "agendada" ? (
          <>
            <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => setSuggestionsOpen(meeting.id, !meeting.suggestions_open))}>
              {meeting.suggestions_open ? <Lock aria-hidden /> : <LockOpen aria-hidden />}
              {meeting.suggestions_open ? "Encerrar sugestões" : "Abrir sugestões"}
            </Button>
            <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => setMeetingStatus(meeting.id, "realizada"))}>
              <CheckCircle2 aria-hidden /> Marcar como realizada
            </Button>
            <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => setMeetingStatus(meeting.id, "cancelada"))}>
              <Ban aria-hidden /> Cancelar reunião
            </Button>
          </>
        ) : (
          <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => setMeetingStatus(meeting.id, "agendada"))}>
            <RotateCcw aria-hidden /> Voltar para agendada
          </Button>
        )}
        {confirm ? (
          <>
            <Button size="sm" variant="destructive" disabled={pending} onClick={() => run(() => deleteMeeting(meeting.id), () => router.push("/admin/reunioes"))}>
              <Trash2 aria-hidden /> Confirmar exclusão
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setConfirm(false)}>
              Voltar
            </Button>
          </>
        ) : (
          <Button size="sm" variant="ghost" className="text-destructive" onClick={() => setConfirm(true)}>
            <Trash2 aria-hidden /> Excluir
          </Button>
        )}
      </div>
      {confirm ? (
        <p className="text-destructive text-sm">Exclui a reunião, a pauta, as sugestões e a ata. Não dá para desfazer.</p>
      ) : null}
      {editing ? (
        <div className="surface squircle rounded-2xl p-5">
          <MeetingForm meeting={meeting} onDone={() => setEditing(false)} />
        </div>
      ) : null}
    </div>
  );
}
