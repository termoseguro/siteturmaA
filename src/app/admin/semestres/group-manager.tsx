"use client";

import { startTransition, useOptimistic, useState, useTransition, type FormEvent } from "react";
import { Check, Pencil, Sparkles, Trash2, Users, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "@/lib/toast";
import { createDefaultGroups, deleteGroup, renameGroup, restoreGroup, type GroupSnapshot } from "@/server/actions/admin";
import { AddGroupForm } from "./forms";

export type ManagedGroup = { id: string; name: string; sort_order: number; members: number };

type Action =
  | { type: "rename"; id: string; name: string }
  | { type: "remove"; id: string }
  | { type: "add"; group: ManagedGroup };

function reducer(state: ManagedGroup[], a: Action): ManagedGroup[] {
  switch (a.type) {
    case "rename":
      return state.map((g) => (g.id === a.id ? { ...g, name: a.name } : g));
    case "remove":
      return state.filter((g) => g.id !== a.id);
    case "add":
      return state.some((g) => g.id === a.group.id)
        ? state
        : [...state, a.group].sort((x, y) => x.sort_order - y.sort_order);
  }
}

function plural(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`;
}

/**
 * Grupos práticos de um semestre: renomear no lugar, remover com "Desfazer"
 * e criar os três de praxe com um clique.
 */
export function GroupManager({ semesterId, groups }: { semesterId: string; groups: ManagedGroup[] }) {
  const [items, apply] = useOptimistic(groups, reducer);
  const [editing, setEditing] = useState<string | null>(null);
  const [creatingDefaults, startDefaults] = useTransition();

  function rename(group: ManagedGroup, name: string, undo = false) {
    const clean = name.trim();
    setEditing(null);
    if (!clean || clean === group.name) return;
    startTransition(async () => {
      apply({ type: "rename", id: group.id, name: clean });
      const res = await renameGroup(group.id, clean);
      if (!res.ok) {
        toast.error(res.message ?? "Não foi possível renomear.");
      } else if (!undo) {
        toast({
          id: `grupo-${group.id}`,
          title: `Renomeado para “${clean}”`,
          action: { label: "Desfazer", onClick: () => rename({ ...group, name: clean }, group.name, true) },
        });
      }
    });
  }

  function remove(group: ManagedGroup) {
    startTransition(async () => {
      apply({ type: "remove", id: group.id });
      let res = await deleteGroup(group.id);
      if (!res.ok && res.needsConfirm) {
        const { schedule, events, announcements } = res.needsConfirm;
        const linked = [
          schedule && plural(schedule, "horário", "horários"),
          events && plural(events, "evento", "eventos"),
          announcements && plural(announcements, "aviso", "avisos"),
        ]
          .filter(Boolean)
          .join(", ");
        const confirmed = window.confirm(
          `“${group.name}” tem ${linked} só dele. Remover o grupo apaga isso junto e não dá para desfazer. Remover mesmo assim?`,
        );
        if (!confirmed) return; // a transição termina e o grupo volta para a tela
        res = await deleteGroup(group.id, true);
      }
      if (!res.ok) {
        toast.error(res.message ?? "Não foi possível remover o grupo.");
        return;
      }
      const snapshot = res.snapshot;
      toast({
        id: `grupo-${group.id}`,
        title: `${group.name} removido`,
        description: res.members ? `${plural(res.members, "aluno ficou", "alunos ficaram")} sem grupo.` : undefined,
        action: snapshot ? { label: "Desfazer", onClick: () => restore(snapshot, group) } : undefined,
      });
    });
  }

  function restore(snapshot: GroupSnapshot, group: ManagedGroup) {
    startTransition(async () => {
      apply({ type: "add", group });
      const res = await restoreGroup(snapshot);
      if (res.ok) toast({ id: `grupo-${group.id}`, title: `${group.name} de volta`, duration: 2500 });
      else toast.error(res.message ?? "Não foi possível restaurar.");
    });
  }

  function createDefaults() {
    startDefaults(async () => {
      const res = await createDefaultGroups(semesterId, 3);
      if (res.ok) toast.success(res.message ?? "Grupos criados.");
      else toast.error(res.message ?? "Não foi possível criar os grupos.");
    });
  }

  return (
    <div className="flex flex-col gap-3">
      {items.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          Nenhum grupo ainda. A turma costuma ter três — crie de uma vez ou um a um.
        </p>
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2">
          {items.map((g) => (
            <li
              key={g.id}
              className="bg-background/60 flex min-h-11 items-center gap-2 rounded-lg border py-1.5 pr-1.5 pl-3"
            >
              {editing === g.id ? (
                <RenameField group={g} onSave={(name) => rename(g, name)} onCancel={() => setEditing(null)} />
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setEditing(g.id)}
                    className="min-w-0 flex-1 truncate text-left font-medium hover:underline"
                    title="Clique para renomear"
                  >
                    {g.name}
                  </button>
                  <span
                    className="text-muted-foreground flex items-center gap-1 text-xs tabular-nums"
                    title="Alunos no grupo"
                  >
                    <Users className="size-3.5" aria-hidden />
                    {g.members}
                  </span>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="size-8"
                    onClick={() => setEditing(g.id)}
                    aria-label={`Renomear ${g.name}`}
                  >
                    <Pencil aria-hidden />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="hover:text-destructive size-8"
                    onClick={() => remove(g)}
                    aria-label={`Remover ${g.name}`}
                  >
                    <Trash2 aria-hidden />
                  </Button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
        <div className="flex-1">
          <AddGroupForm semesterId={semesterId} />
        </div>
        {items.length < 3 ? (
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={createDefaults}
            disabled={creatingDefaults}
            className="h-9"
          >
            <Sparkles aria-hidden /> {creatingDefaults ? "Criando…" : "Criar Grupo 1, 2 e 3"}
          </Button>
        ) : null}
      </div>
    </div>
  );
}

function RenameField({
  group,
  onSave,
  onCancel,
}: {
  group: ManagedGroup;
  onSave: (name: string) => void;
  onCancel: () => void;
}) {
  const [value, setValue] = useState(group.name);
  function submit(e: FormEvent) {
    e.preventDefault();
    onSave(value);
  }
  return (
    <form onSubmit={submit} className="flex flex-1 items-center gap-1">
      <Input
        autoFocus
        value={value}
        maxLength={40}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") onCancel();
        }}
        onFocus={(e) => e.currentTarget.select()}
        aria-label={`Novo nome para ${group.name}`}
        className="h-8"
      />
      <Button type="submit" size="icon" variant="ghost" className="size-8" aria-label="Salvar nome">
        <Check aria-hidden />
      </Button>
      <Button type="button" size="icon" variant="ghost" className="size-8" onClick={onCancel} aria-label="Cancelar">
        <X aria-hidden />
      </Button>
    </form>
  );
}
