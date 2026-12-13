import type { Metadata } from "next";
import { FolderOpen } from "lucide-react";

import { EmptyState } from "@/components/common/empty-state";
import { MaterialAdminRow, type AdminMaterial } from "@/components/materials/admin/material-admin-row";
import { ShareMaterial } from "@/components/materials/material-form";
import { Badge } from "@/components/ui/badge";
import { requireStaff } from "@/lib/auth/guards";
import { MATERIAL_KIND_LABEL, fileTypeLabel, formatBytes, urlHost } from "@/lib/materials";
import { getActiveSemester } from "@/lib/semesters";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Materiais" };

export default async function AdminMateriaisPage() {
  const staff = await requireStaff();
  const supabase = await createClient();
  const semester = await getActiveSemester();
  if (!semester) {
    return <EmptyState icon={<FolderOpen aria-hidden />} title="Nenhum semestre ativo" description="Ative um semestre para organizar os materiais." />;
  }

  const [{ data: subjects }, { data }] = await Promise.all([
    supabase.from("subjects").select("id, name").eq("semester_id", semester.id).order("name"),
    supabase
      .from("materials")
      .select(
        "id, subject_id, kind, title, description, url, file_path, file_name, file_size, mime_type, status, review_note, created_at, author:profiles!materials_uploaded_by_fkey(full_name)",
      )
      .eq("semester_id", semester.id)
      .order("created_at", { ascending: false }),
  ]);
  const subjectName = new Map((subjects ?? []).map((s) => [s.id, s.name]));
  const rows: AdminMaterial[] = (data ?? []).map((m) => ({
    id: m.id,
    subject_id: m.subject_id,
    kind: m.kind,
    title: m.title,
    description: m.description,
    url: m.url,
    file_name: m.file_name,
    status: m.status,
    review_note: m.review_note,
    has_file: Boolean(m.file_path),
    author: m.author?.full_name ?? null,
    meta: [
      MATERIAL_KIND_LABEL[m.kind],
      m.subject_id ? (subjectName.get(m.subject_id) ?? "Geral") : "Geral",
      m.file_path ? [fileTypeLabel(m.mime_type, m.file_name), formatBytes(m.file_size)].filter(Boolean).join(" ") : m.url ? urlHost(m.url) : null,
    ]
      .filter(Boolean)
      .join(" · "),
  }));
  const pending = rows.filter((r) => r.status === "pendente");
  const published = rows.filter((r) => r.status === "publicado");
  const declined = rows.filter((r) => r.status === "recusado");
  const common = { subjects: subjects ?? [], userId: staff.id, semesterId: semester.id };

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold tracking-[-0.02em]">Materiais</h1>
        <p className="text-muted-foreground text-sm text-pretty">
          O que você publica aqui já aparece para a turma. Envios dos alunos esperam a sua revisão: confira se o arquivo abre
          e se pode ser compartilhado.
        </p>
      </header>

      <ShareMaterial {...common} staff />

      {pending.length > 0 ? (
        <section className="flex flex-col gap-3">
          <h2 className="flex items-center gap-2 text-lg font-bold tracking-[-0.02em]">
            Para revisar <Badge variant="highlight">{pending.length}</Badge>
          </h2>
          <ul className="surface squircle flex flex-col overflow-hidden rounded-2xl">
            {pending.map((m) => (
              <MaterialAdminRow key={m.id} material={m} {...common} />
            ))}
          </ul>
        </section>
      ) : null}

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-bold tracking-[-0.02em]">Publicados ({published.length})</h2>
        {published.length > 0 ? (
          <ul className="surface squircle flex flex-col overflow-hidden rounded-2xl">
            {published.map((m) => (
              <MaterialAdminRow key={m.id} material={m} {...common} />
            ))}
          </ul>
        ) : (
          <EmptyState icon={<FolderOpen aria-hidden />} title="Nada publicado ainda" description="Publique os slides da primeira aula ou um resumo para puxar a turma." />
        )}
      </section>

      {declined.length > 0 ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-bold tracking-[-0.02em]">Recusados ({declined.length})</h2>
          <ul className="surface squircle flex flex-col overflow-hidden rounded-2xl">
            {declined.map((m) => (
              <MaterialAdminRow key={m.id} material={m} {...common} />
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
