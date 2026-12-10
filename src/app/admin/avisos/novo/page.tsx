import { randomUUID } from "node:crypto";
import type { Metadata } from "next";
import { Megaphone } from "lucide-react";

import { AnnouncementForm } from "@/components/announcements/announcement-form";
import { BackLink } from "@/components/announcements/back-link";
import { EmptyState } from "@/components/common/empty-state";
import { Card, CardContent } from "@/components/ui/card";
import { getActiveSemester } from "@/lib/semesters";
import { loadEditorData } from "../editor-data";

export const metadata: Metadata = { title: "Novo aviso" };

export default async function NovoAvisoPage() {
  const semester = await getActiveSemester();
  if (!semester) {
    return (
      <EmptyState
        icon={<Megaphone aria-hidden />}
        title="Nenhum semestre ativo"
        description="Ative um semestre em Semestres e grupos para publicar avisos."
      />
    );
  }
  const { groups, whatsappGroups } = await loadEditorData(semester.id);

  return (
    <div className="flex flex-col gap-4">
      <BackLink />
      <header>
        <h1 className="text-2xl leading-tight font-bold tracking-[-0.02em]">Novo aviso</h1>
        <p className="text-muted-foreground text-sm">Para {semester.label}.</p>
      </header>
      <Card>
        <CardContent>
          <AnnouncementForm
            isNew
            // O id nasce aqui: clique duplo em "Publicar" atualiza o mesmo aviso em vez de criar dois.
            initial={{
              id: randomUUID(),
              semester_id: semester.id,
              title: "",
              body: "",
              audience: "all",
              group_ids: [],
              is_urgent: false,
              is_official: false,
              pinned: false,
              send_whatsapp: true,
              status: "draft",
            }}
            groups={groups}
            whatsappGroups={whatsappGroups}
            alreadyDelivered={0}
          />
        </CardContent>
      </Card>
    </div>
  );
}
