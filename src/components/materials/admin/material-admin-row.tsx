"use client";

import { useState, useTransition } from "react";
import { Ban, Check, ExternalLink, Pencil, RotateCcw } from "lucide-react";

import { DeleteMaterialButton } from "@/components/materials/delete-material-button";
import { MATERIAL_KIND_TONE, MaterialKindIcon } from "@/components/materials/kind-icon";
import { MaterialForm, type EditableMaterial, type SubjectOption } from "@/components/materials/material-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { reviewMaterial } from "@/server/actions/materials";

export type AdminMaterial = EditableMaterial & {
  status: string;
  review_note: string | null;
  has_file: boolean;
  meta: string;
  author: string | null;
};

export function MaterialAdminRow({
  material,
  subjects,
  userId,
  semesterId,
}: {
  material: AdminMaterial;
  subjects: SubjectOption[];
  userId: string;
  semesterId: string;
}) {
  const [pending, start] = useTransition();
  const [declining, setDeclining] = useState(false);
  const [editing, setEditing] = useState(false);
  const [note, setNote] = useState("");
  const href = material.has_file ? `/api/arquivos/material/${material.id}` : (material.url ?? "#");

  function review(status: "publicado" | "recusado" | "pendente") {
    start(async () => {
      const res = await reviewMaterial(material.id, status, note);
      if (res.ok) {
        toast.success(res.message ?? "Feito.");
        setDeclining(false);
      } else toast.error(res.message ?? "Não deu certo.");
    });
  }

  return (
    <li className="flex flex-col gap-2 px-4 py-3.5 not-first:border-t" aria-busy={pending || undefined}>
      <div className="flex items-start gap-3">
        <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl", MATERIAL_KIND_TONE[material.kind])}>
          <MaterialKindIcon kind={material.kind} />
        </span>
        <div className="min-w-0 flex-1">
          <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 leading-snug font-semibold hover:underline">
            {material.title} <ExternalLink className="text-muted-foreground size-3.5 shrink-0" aria-hidden />
          </a>
          <p className="text-muted-foreground mt-0.5 text-xs">{material.meta}</p>
          {material.description ? <p className="text-muted-foreground mt-1 text-sm">{material.description}</p> : null}
          {material.author ? <p className="text-muted-foreground mt-1 text-xs">Enviado por {material.author}</p> : null}
          {material.status === "recusado" && material.review_note ? (
            <p className="text-muted-foreground mt-1 text-sm">Motivo: {material.review_note}</p>
          ) : null}
        </div>
      </div>

      {editing ? (
        <div className="bg-muted/50 rounded-2xl p-4">
          <MaterialForm userId={userId} semesterId={semesterId} subjects={subjects} material={material} staff onDone={() => setEditing(false)} />
        </div>
      ) : null}

      {declining ? (
        <div className="flex flex-col gap-2">
          <label htmlFor={`note-${material.id}`} className="text-sm font-semibold">
            Motivo (a pessoa que enviou vê)
          </label>
          <Input
            id={`note-${material.id}`}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={500}
            placeholder="Ex.: material com direitos autorais, arquivo errado"
          />
          <div className="flex gap-1.5">
            <Button size="sm" variant="destructive" disabled={pending} onClick={() => review("recusado")}>
              <Ban aria-hidden /> Recusar
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setDeclining(false)}>
              Voltar
            </Button>
          </div>
        </div>
      ) : (
        <div className="-ml-2 flex flex-wrap gap-1">
          {material.status !== "publicado" ? (
            <Button size="sm" disabled={pending} onClick={() => review("publicado")}>
              <Check aria-hidden /> Publicar
            </Button>
          ) : null}
          {material.status === "pendente" ? (
            <Button size="sm" variant="ghost" disabled={pending} onClick={() => setDeclining(true)}>
              <Ban aria-hidden /> Recusar
            </Button>
          ) : null}
          {material.status === "publicado" ? (
            <Button size="sm" variant="ghost" disabled={pending} onClick={() => review("pendente")}>
              <RotateCcw aria-hidden /> Tirar do ar
            </Button>
          ) : null}
          <Button size="sm" variant="ghost" onClick={() => setEditing((v) => !v)}>
            <Pencil aria-hidden /> {editing ? "Fechar" : "Editar"}
          </Button>
          <DeleteMaterialButton materialId={material.id} />
        </div>
      )}
    </li>
  );
}
