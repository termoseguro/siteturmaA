"use client";

import type { ReactNode } from "react";
import { Archive, ArchiveRestore, FileText, Trash2 } from "lucide-react";

import { SubmitButton } from "@/components/forms/submit-button";
import { deleteAnnouncement, setAnnouncementStatus } from "@/server/actions/announcements";

/** Ações de situação do aviso (arquivar, restaurar, voltar a rascunho, apagar rascunho). */
export function AnnouncementStatusActions({
  id,
  status,
  wasPublished,
}: {
  id: string;
  status: "draft" | "published" | "archived";
  wasPublished: boolean;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {status === "published" ? (
        <>
          <StatusForm id={id} action="archive" icon={<Archive aria-hidden />} label="Arquivar" />
          <StatusForm id={id} action="unpublish" icon={<FileText aria-hidden />} label="Voltar para rascunho" />
        </>
      ) : null}
      {status === "archived" ? (
        <StatusForm
          id={id}
          action="restore"
          icon={<ArchiveRestore aria-hidden />}
          label={wasPublished ? "Restaurar no portal" : "Restaurar como rascunho"}
        />
      ) : null}
      {status === "draft" && wasPublished ? (
        <StatusForm id={id} action="archive" icon={<Archive aria-hidden />} label="Arquivar" />
      ) : null}
      {status === "draft" && !wasPublished ? (
        <form
          action={deleteAnnouncement}
          onSubmit={(e) => {
            if (!window.confirm("Apagar este rascunho? Não dá para desfazer.")) e.preventDefault();
          }}
        >
          <input type="hidden" name="id" value={id} />
          <SubmitButton variant="ghost" size="sm" className="text-destructive hover:bg-destructive/10 hover:text-destructive" pendingText="Apagando…">
            <Trash2 aria-hidden />
            Apagar rascunho
          </SubmitButton>
        </form>
      ) : null}
    </div>
  );
}

function StatusForm({
  id,
  action,
  icon,
  label,
}: {
  id: string;
  action: "archive" | "restore" | "unpublish";
  icon: ReactNode;
  label: string;
}) {
  return (
    <form action={setAnnouncementStatus}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="action" value={action} />
      <SubmitButton variant="outline" size="sm">
        {icon}
        {label}
      </SubmitButton>
    </form>
  );
}
