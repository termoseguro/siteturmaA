import type { Metadata } from "next";
import Link from "next/link";
import { Download, ExternalLink, FolderOpen, Hourglass, Search } from "lucide-react";

import { PageHeader } from "@/components/brand/page-header";
import { PageTransition } from "@/components/brand/page-transition";
import { SectionHeading } from "@/components/brand/section-heading";
import { EmptyState } from "@/components/common/empty-state";
import { DeleteMaterialButton } from "@/components/materials/delete-material-button";
import { MATERIAL_KIND_TONE, MaterialKindIcon } from "@/components/materials/kind-icon";
import { ShareMaterial } from "@/components/materials/material-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getCurrentProfile, isStaff } from "@/lib/auth/guards";
import { MATERIAL_KIND_LABEL, MATERIAL_STATUS_LABEL, fileTypeLabel, formatBytes, urlHost } from "@/lib/materials";
import { getSemesterByCode } from "@/lib/semesters";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Materiais" };

type Row = {
  id: string;
  subject_id: string | null;
  kind: string;
  title: string;
  description: string | null;
  url: string | null;
  file_path: string | null;
  file_name: string | null;
  file_size: number | null;
  mime_type: string | null;
  status: string;
  review_note: string | null;
  uploaded_by: string | null;
  created_at: string;
  author: { full_name: string; display_name: string | null } | null;
};

function MaterialItem({ m, mine, staff }: { m: Row; mine: boolean; staff: boolean }) {
  const href = m.file_path ? `/api/arquivos/material/${m.id}` : (m.url ?? "#");
  const meta = [
    MATERIAL_KIND_LABEL[m.kind],
    m.file_path ? [fileTypeLabel(m.mime_type, m.file_name), formatBytes(m.file_size)].filter(Boolean).join(" ") : m.url ? urlHost(m.url) : null,
  ].filter(Boolean);
  const author = m.author ? m.author.display_name || m.author.full_name.split(" ")[0] : null;
  return (
    <li className="flex items-start gap-3 px-4 py-3.5 not-first:border-t">
      <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl", MATERIAL_KIND_TONE[m.kind])}>
        <MaterialKindIcon kind={m.kind} />
      </span>
      <div className="min-w-0 flex-1">
        <a href={href} target="_blank" rel="noopener noreferrer" className="leading-snug font-semibold text-pretty hover:underline">
          {m.title}
        </a>
        <p className="text-muted-foreground mt-0.5 text-xs">{meta.join(" · ")}</p>
        {m.description ? <p className="text-muted-foreground mt-1 line-clamp-2 text-sm text-pretty">{m.description}</p> : null}
        {author ? <p className="text-muted-foreground mt-1 text-xs">Compartilhado por {author}</p> : null}
        {mine || staff ? (
          <div className="-ml-3 mt-1">
            <DeleteMaterialButton materialId={m.id} />
          </div>
        ) : null}
      </div>
      <div className="flex shrink-0 items-center">
        {m.file_path ? (
          <Button asChild size="icon" variant="ghost" aria-label={`Baixar ${m.title}`}>
            <a href={`/api/arquivos/material/${m.id}?baixar=1`}>
              <Download aria-hidden />
            </a>
          </Button>
        ) : (
          <Button asChild size="icon" variant="ghost" aria-label={`Abrir ${m.title}`}>
            <a href={href} target="_blank" rel="noopener noreferrer">
              <ExternalLink aria-hidden />
            </a>
          </Button>
        )}
      </div>
    </li>
  );
}

export default async function MateriaisPage({ params, searchParams }: PageProps<"/[semestre]/materiais">) {
  const { semestre } = await params;
  const sp = await searchParams;
  const semester = (await getSemesterByCode(semestre))!;
  const me = (await getCurrentProfile())!;
  const staff = isStaff(me);
  const supabase = await createClient();
  const base = `/${semestre}/materiais`;
  const filter = typeof sp.materia === "string" ? sp.materia : null;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 80) : "";

  let query = supabase
    .from("materials")
    .select(
      "id, subject_id, kind, title, description, url, file_path, file_name, file_size, mime_type, status, review_note, uploaded_by, created_at, author:profiles!materials_uploaded_by_fkey(full_name, display_name)",
    )
    .eq("semester_id", semester.id)
    .order("created_at", { ascending: false });
  if (q) query = query.ilike("title", `%${q.replace(/[%_\\]/g, "")}%`);

  const [{ data: subjects }, { data }] = await Promise.all([
    supabase.from("subjects").select("id, name").eq("semester_id", semester.id).order("name"),
    query,
  ]);
  const rows = (data ?? []) as Row[];
  const published = rows.filter((r) => r.status === "publicado");
  const mine = rows.filter((r) => r.uploaded_by === me.id && r.status !== "publicado");
  const subjectName = new Map((subjects ?? []).map((s) => [s.id, s.name]));

  const counts = new Map<string, number>();
  for (const r of published) counts.set(r.subject_id ?? "geral", (counts.get(r.subject_id ?? "geral") ?? 0) + 1);

  const visible = filter ? published.filter((r) => (r.subject_id ?? "geral") === filter) : published;
  // Sem filtro: agrupa por matéria (na ordem alfabética), com "Geral" no fim.
  const groups: { key: string; name: string; items: Row[] }[] = [];
  for (const s of subjects ?? []) {
    const items = visible.filter((r) => r.subject_id === s.id);
    if (items.length) groups.push({ key: s.id, name: s.name, items });
  }
  const general = visible.filter((r) => !r.subject_id || !subjectName.has(r.subject_id));
  if (general.length) groups.push({ key: "geral", name: "Geral", items: general });

  const chips = [
    { key: null as string | null, label: "Tudo", count: published.length },
    ...(subjects ?? []).filter((s) => counts.get(s.id)).map((s) => ({ key: s.id as string | null, label: s.name, count: counts.get(s.id)! })),
    ...(counts.get("geral") ? [{ key: "geral" as string | null, label: "Geral", count: counts.get("geral")! }] : []),
  ];

  return (
    <PageTransition>
      <div className="flex flex-col gap-6">
        <PageHeader
          title="Materiais"
          description="Resumos, slides, listas e provas antigas da turma, separados por matéria. Quem ajuda hoje é ajudado na semana de prova."
        />

        <ShareMaterial
          userId={me.id}
          semesterId={semester.id}
          subjects={subjects ?? []}
          defaultSubjectId={filter && filter !== "geral" ? filter : null}
          staff={staff}
        />

        {published.length > 0 ? (
          <form action={base} className="relative" role="search">
            {filter ? <input type="hidden" name="materia" value={filter} /> : null}
            <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2" aria-hidden />
            <label htmlFor="busca" className="sr-only">
              Buscar material pelo título
            </label>
            <input
              id="busca"
              name="q"
              defaultValue={q}
              placeholder="Buscar pelo título"
              className="bg-card focus-visible:ring-ring/40 h-11 w-full rounded-xl border pr-3 pl-10 text-[0.95rem] outline-none focus-visible:ring-[3px]"
            />
          </form>
        ) : null}

        {chips.length > 2 ? (
          <nav aria-label="Filtrar por matéria" className="-mx-4 -mt-2 overflow-x-auto px-4 [scrollbar-width:none]">
            <ul className="flex gap-2">
              {chips.map((c) => {
                const active = filter === c.key;
                const params = new URLSearchParams();
                if (c.key) params.set("materia", c.key);
                if (q) params.set("q", q);
                const href = params.size ? `${base}?${params}` : base;
                return (
                  <li key={c.key ?? "tudo"}>
                    <Link
                      href={href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "focus-visible:ring-ring/40 inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm font-semibold whitespace-nowrap transition-colors outline-none focus-visible:ring-[3px]",
                        active ? "border-primary bg-primary text-primary-foreground" : "bg-card text-foreground/80 hover:text-foreground",
                      )}
                    >
                      {c.label}
                      <span data-numeric className={cn("tabular-nums", active ? "text-primary-foreground/80" : "text-muted-foreground")}>
                        {c.count}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        ) : null}

        {mine.length > 0 ? (
          <section className="flex flex-col gap-3">
            <SectionHeading title="Seus envios" icon={<Hourglass aria-hidden />} />
            <ul className="flex flex-col gap-2">
              {mine.map((m) => (
                <li key={m.id} className="bg-card flex flex-col gap-1 rounded-2xl border px-4 py-3">
                  <div className="flex items-center gap-3">
                    <span className="min-w-0 flex-1 truncate text-sm font-semibold">{m.title}</span>
                    <Badge variant={m.status === "recusado" ? "danger" : "muted"}>{MATERIAL_STATUS_LABEL[m.status]}</Badge>
                  </div>
                  {m.status === "recusado" && m.review_note ? (
                    <p className="text-muted-foreground text-sm">Motivo: {m.review_note}</p>
                  ) : null}
                  <div className="-ml-3">
                    <DeleteMaterialButton materialId={m.id} label={m.status === "pendente" ? "Cancelar envio" : "Excluir"} />
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {groups.length > 0 ? (
          groups.map((g) => (
            <section key={g.key} aria-labelledby={`mat-${g.key}`} className="flex flex-col gap-3">
              <h2 id={`mat-${g.key}`} className="px-1 text-xl leading-tight font-bold tracking-[-0.02em]">
                {g.name}
              </h2>
              <ul className="surface squircle flex flex-col overflow-hidden rounded-2xl">
                {g.items.map((m) => (
                  <MaterialItem key={m.id} m={m} mine={m.uploaded_by === me.id} staff={staff} />
                ))}
              </ul>
            </section>
          ))
        ) : (
          <EmptyState
            icon={<FolderOpen aria-hidden />}
            title={q ? "Nada com esse título" : "O banco ainda está vazio"}
            description={
              q
                ? "Tente outra palavra ou veja tudo da matéria."
                : "Seja a primeira pessoa a compartilhar um resumo ou os slides de uma aula. Tudo fica separado por matéria."
            }
          />
        )}
      </div>
    </PageTransition>
  );
}
