"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import { Pencil, Search, Trash2, Users } from "lucide-react";

import { useIdempotentAction } from "@/components/admin/use-idempotent-action";
import { CheckboxField } from "@/components/forms/checkbox-field";
import { Field } from "@/components/forms/field";
import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { toast } from "@/lib/toast";
import {
  deleteWhatsAppGroup,
  fetchZapiGroups,
  saveWhatsAppGroup,
  type ZapiGroupsResult,
} from "@/server/actions/whatsapp";

export type SemesterOption = { id: string; label: string; isActive: boolean; groups: { id: string; name: string }[] };

export type GroupRow = {
  id: string;
  name: string;
  zapiGroupId: string;
  kind: "general" | "practical";
  semesterId: string;
  semesterCode: string;
  practicalGroupId: string | null;
  practicalGroupName: string | null;
  isActive: boolean;
};

/** Grupos de WhatsApp do bot: lista, cadastro/edição e "buscar meus grupos" na Z-API. */
export function WhatsAppGroups({
  groups,
  semesters,
  canFetch,
}: {
  groups: GroupRow[];
  semesters: SemesterOption[];
  canFetch: boolean;
}) {
  const [editing, setEditing] = useState<GroupRow | null>(null);
  const [prefill, setPrefill] = useState<{ name: string; id: string } | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [removing, startRemove] = useTransition();

  function edit(g: GroupRow) {
    setEditing(g);
    setPrefill(null);
    setFormKey((k) => k + 1);
    requestAnimationFrame(() => document.getElementById("wa-group-form")?.scrollIntoView({ block: "start" }));
  }

  const resetForm = useCallback(() => {
    setEditing(null);
    setPrefill(null);
    setFormKey((k) => k + 1);
  }, []);

  function remove(g: GroupRow) {
    if (!window.confirm(`Remover “${g.name}”? O bot para de responder e de mandar avisos nesse grupo.`)) return;
    startRemove(async () => {
      const res = await deleteWhatsAppGroup(g.id);
      if (res.ok) {
        toast.success(res.message ?? "Grupo removido.");
        if (editing?.id === g.id) resetForm();
      } else toast.error(res.message ?? "Não foi possível remover.");
    });
  }

  const registered = new Set(groups.map((g) => g.zapiGroupId));

  return (
    <div className="flex flex-col gap-4">
      {groups.length === 0 ? (
        <p className="text-muted-foreground bg-card/60 rounded-2xl border px-4 py-5 text-sm text-pretty">
          Nenhum grupo cadastrado. Adicione o número do bot ao grupo geral da turma (e aos subgrupos dos grupos
          práticos, se houver) e cadastre cada um aqui.
        </p>
      ) : (
        <ul className="surface squircle flex flex-col divide-y overflow-hidden rounded-2xl">
          {groups.map((g) => (
            <li key={g.id} className="flex min-h-14 items-center gap-3 py-2.5 pr-2 pl-4">
              <Users className="text-muted-foreground size-5 shrink-0" strokeWidth={1.9} aria-hidden />
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <p className="flex flex-wrap items-center gap-2 text-[0.95rem] leading-snug font-semibold">
                  <span className="min-w-0 truncate">{g.name}</span>
                  {g.kind === "general" ? (
                    <Badge variant="secondary">Geral</Badge>
                  ) : (
                    <Badge variant="outline">{g.practicalGroupName ?? "Grupo prático"}</Badge>
                  )}
                  {g.semesterCode ? <Badge variant="muted">{g.semesterCode.toUpperCase()}</Badge> : null}
                  {!g.isActive ? <Badge variant="warning">Pausado</Badge> : null}
                </p>
                <p className="text-muted-foreground truncate font-mono text-xs">{g.zapiGroupId}</p>
              </div>
              <Button type="button" size="icon" variant="ghost" className="size-11" onClick={() => edit(g)} aria-label={`Editar ${g.name}`}>
                <Pencil aria-hidden />
              </Button>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="hover:text-destructive size-11"
                disabled={removing}
                onClick={() => remove(g)}
                aria-label={`Remover ${g.name}`}
              >
                <Trash2 aria-hidden />
              </Button>
            </li>
          ))}
        </ul>
      )}

      <Card id="wa-group-form" className="scroll-mt-32">
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-[1.05rem] font-bold tracking-[-0.015em]">
              {editing ? `Editar “${editing.name}”` : "Cadastrar grupo"}
            </h3>
            {editing ? (
              <Button type="button" variant="ghost" size="sm" onClick={resetForm}>
                Cancelar edição
              </Button>
            ) : null}
          </div>

          {!editing ? (
            <ZapiGroupPicker
              canFetch={canFetch}
              registered={registered}
              onPick={(g) => {
                setPrefill({ name: g.name, id: g.id });
                setFormKey((k) => k + 1);
              }}
            />
          ) : null}

          <GroupForm key={formKey} editing={editing} prefill={prefill} semesters={semesters} onSaved={resetForm} />
        </CardContent>
      </Card>
    </div>
  );
}

function ZapiGroupPicker({
  canFetch,
  registered,
  onPick,
}: {
  canFetch: boolean;
  registered: Set<string>;
  onPick: (g: { id: string; name: string }) => void;
}) {
  const [result, setResult] = useState<ZapiGroupsResult | null>(null);
  const [loading, start] = useTransition();

  function load() {
    start(async () => {
      const res = await fetchZapiGroups();
      setResult(res);
      if (!res.ok) toast.error(res.message ?? "Não foi possível buscar os grupos.");
    });
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" variant="secondary" onClick={load} disabled={!canFetch || loading} aria-busy={loading || undefined}>
          <Search aria-hidden />
          {loading ? "Buscando…" : "Buscar meus grupos"}
        </Button>
        <p className="text-muted-foreground min-w-0 flex-1 text-xs text-pretty">
          {canFetch
            ? "Lista os grupos em que o número do bot está, para não copiar o id à mão."
            : "Disponível quando o número do bot estiver conectado. Até lá, cole o id do grupo da Z-API."}
        </p>
      </div>
      {result?.ok && result.groups ? (
        result.groups.length === 0 ? (
          <p className="text-muted-foreground text-sm">{result.message}</p>
        ) : (
          <ul className="flex max-h-64 flex-col divide-y overflow-y-auto rounded-xl border">
            {result.groups.map((g) => {
              const already = registered.has(g.id);
              return (
                <li key={g.id} className="flex min-h-12 items-center gap-3 py-1.5 pr-1.5 pl-3">
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-sm font-semibold">{g.name}</span>
                    <span className="text-muted-foreground truncate font-mono text-xs">{g.id}</span>
                  </span>
                  {already ? (
                    <Badge variant="success">Cadastrado</Badge>
                  ) : (
                    <Button type="button" size="sm" variant="outline" onClick={() => onPick(g)}>
                      Usar
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        )
      ) : null}
    </div>
  );
}

function GroupForm({
  editing,
  prefill,
  semesters,
  onSaved,
}: {
  editing: GroupRow | null;
  prefill: { name: string; id: string } | null;
  semesters: SemesterOption[];
  onSaved: () => void;
}) {
  const [state, action] = useIdempotentAction(saveWhatsAppGroup);
  const err = state.fieldErrors ?? {};
  const activeId = semesters.find((s) => s.isActive)?.id ?? semesters[0]?.id ?? "";
  const [semesterId, setSemesterId] = useState(editing?.semesterId ?? activeId);
  const [kind, setKind] = useState<"general" | "practical">(editing?.kind ?? "general");
  const practical = semesters.find((s) => s.id === semesterId)?.groups ?? [];

  useEffect(() => {
    if (state.ok) {
      toast.success(state.message ?? "Grupo salvo.");
      onSaved();
    }
  }, [state, onSaved]);

  if (semesters.length === 0) {
    return <p className="text-muted-foreground text-sm">Crie um semestre em Semestres e grupos antes de cadastrar grupos.</p>;
  }

  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2">
      <input type="hidden" name="id" value={editing?.id ?? ""} />
      <Field id="wa-name" label="Nome" hint="Como o grupo aparece aqui no painel." error={err.name}>
        <Input id="wa-name" name="name" defaultValue={editing?.name ?? prefill?.name ?? ""} maxLength={80} required placeholder="Turma 2A geral" />
      </Field>
      <Field id="wa-zapi" label="Id do grupo na Z-API" hint="Termina em -group." error={err.zapi_group_id}>
        <Input
          id="wa-zapi"
          name="zapi_group_id"
          defaultValue={editing?.zapiGroupId ?? prefill?.id ?? ""}
          required
          inputMode="numeric"
          autoComplete="off"
          spellCheck={false}
          placeholder="120363019502650977-group"
          className="font-mono"
        />
      </Field>
      <Field id="wa-semester" label="Semestre" error={err.semester_id}>
        <NativeSelect id="wa-semester" name="semester_id" value={semesterId} onChange={(e) => setSemesterId(e.target.value)}>
          {semesters.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
              {s.isActive ? " (ativo)" : ""}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <Field id="wa-kind" label="Tipo" error={err.kind}>
        <NativeSelect id="wa-kind" name="kind" value={kind} onChange={(e) => setKind(e.target.value as "general" | "practical")}>
          <option value="general">Geral (turma toda)</option>
          <option value="practical">Subgrupo de grupo prático</option>
        </NativeSelect>
      </Field>
      {kind === "practical" ? (
        <Field
          id="wa-practical"
          label="Grupo prático"
          error={err.practical_group_id}
          hint={practical.length === 0 ? "Este semestre ainda não tem grupos práticos." : undefined}
          className="sm:col-span-2"
        >
          <NativeSelect id="wa-practical" name="practical_group_id" defaultValue={editing?.practicalGroupId ?? ""} required>
            <option value="" disabled>
              Escolha…
            </option>
            {practical.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </NativeSelect>
        </Field>
      ) : (
        <input type="hidden" name="practical_group_id" value="" />
      )}
      <CheckboxField
        id="wa-active"
        name="is_active"
        defaultChecked={editing?.isActive ?? true}
        label="Ativo"
        description="Pausado, o bot não responde nesse grupo e os avisos não vão para ele."
        className="sm:col-span-2"
      />
      <div className="flex flex-col gap-2 sm:col-span-2">
        <FormMessage state={state.ok ? {} : state} />
        <SubmitButton pendingText="Salvando…">{editing ? "Salvar alterações" : "Cadastrar grupo"}</SubmitButton>
      </div>
    </form>
  );
}
