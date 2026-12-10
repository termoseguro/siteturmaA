"use client";

import { startTransition, useEffect, useOptimistic, useRef, type KeyboardEvent } from "react";
import { Check, MessageCircle, Undo2, X } from "lucide-react";

import { EmptyState } from "@/components/common/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { assignStudentGroup, updateStudentStatus } from "@/server/actions/admin";
import { Kbd } from "./kbd";
import type { StudentRow } from "./student-rows";

type Group = { id: string; name: string };
export type StudentFilter = "pending" | "approved" | "rejected";

type OptimisticAction =
  | { type: "status"; id: string; status: StudentRow["status"] }
  | { type: "group"; id: string; groupId: string | null }
  | { type: "upsert"; row: StudentRow; index: number };

function reducer(state: StudentRow[], action: OptimisticAction): StudentRow[] {
  switch (action.type) {
    case "status":
      return state.map((r) => (r.id === action.id ? { ...r, status: action.status } : r));
    case "group":
      return state.map((r) => (r.id === action.id ? { ...r, groupId: action.groupId } : r));
    case "upsert": {
      if (state.some((r) => r.id === action.row.id)) {
        return state.map((r) => (r.id === action.row.id ? action.row : r));
      }
      const next = [...state];
      next.splice(Math.min(action.index, next.length), 0, action.row);
      return next;
    }
  }
}

const STATUS_DONE: Record<StudentRow["status"], string> = {
  approved: "Aprovado",
  rejected: "Recusado",
  pending: "De volta para pendentes",
  blocked: "Bloqueado",
};

function isTyping(target: EventTarget | null) {
  return target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
}

/**
 * Lista de alunos do painel com ações otimistas e "Desfazer" no toast.
 * Atalhos no cartão focado: A aprova, R recusa, ↑/↓ (ou J/K) navegam.
 */
export function StudentList({
  rows,
  filter,
  semesterId = null,
  groups = [],
  focusId,
  variant = "full",
}: {
  rows: StudentRow[];
  filter: StudentFilter;
  semesterId?: string | null;
  groups?: Group[];
  focusId?: string;
  variant?: "full" | "compact";
}) {
  const [optimisticRows, apply] = useOptimistic(rows, reducer);
  const listRef = useRef<HTMLUListElement>(null);
  const visible = optimisticRows.filter((r) => r.status === filter);
  const groupName = new Map(groups.map((g) => [g.id, g.name]));

  const canApprove = filter !== "approved";
  const canReject = filter === "pending";

  // Vindo do menu de comandos (?aluno=id): foca e rola até o cartão.
  useEffect(() => {
    if (!focusId) return;
    const el = document.getElementById(`aluno-${focusId}`);
    el?.scrollIntoView({ block: "center" });
    el?.focus({ preventScroll: true });
  }, [focusId]);

  function items() {
    return Array.from(listRef.current?.querySelectorAll<HTMLElement>("[data-student-item]") ?? []);
  }

  function changeStatus(row: StudentRow, status: "approved" | "rejected") {
    const previous = row.status;
    const index = optimisticRows.findIndex((r) => r.id === row.id);
    const toastId = `aluno-${row.id}`;

    startTransition(async () => {
      apply({ type: "status", id: row.id, status });
      toast({
        id: toastId,
        title: STATUS_DONE[status],
        description: row.name,
        variant: "success",
        action: { label: "Desfazer", onClick: () => undoStatus(row, previous, index) },
      });
      try {
        const res = await updateStudentStatus(row.id, status);
        if (!res.ok) toast.error(res.message ?? "Não foi possível salvar.", { id: toastId, description: row.name });
      } catch {
        toast.error("Falha de conexão. Tente de novo.", { id: toastId, description: row.name });
      }
    });
  }

  function undoStatus(row: StudentRow, previous: StudentRow["status"], index: number) {
    startTransition(async () => {
      apply({ type: "upsert", row: { ...row, status: previous }, index });
      try {
        const res = await updateStudentStatus(row.id, previous, { undo: true });
        if (res.ok) toast({ title: "Desfeito", description: row.name, duration: 2500 });
        else toast.error(res.message ?? "Não foi possível desfazer.", { description: row.name });
      } catch {
        toast.error("Falha de conexão ao desfazer.", { description: row.name });
      }
    });
  }

  function changeGroup(row: StudentRow, groupId: string | null, undo = false) {
    if (!semesterId) return;
    const previous = row.groupId;
    const toastId = `grupo-${row.id}`;
    startTransition(async () => {
      apply({ type: "group", id: row.id, groupId });
      if (!undo) {
        toast({
          id: toastId,
          title: groupId ? `Movido para ${groupName.get(groupId) ?? "o grupo"}` : "Agora sem grupo",
          description: row.name,
          action: { label: "Desfazer", onClick: () => changeGroup({ ...row, groupId }, previous, true) },
        });
      }
      try {
        const res = await assignStudentGroup(row.id, semesterId, groupId, { undo });
        if (!res.ok) toast.error(res.message ?? "Não foi possível trocar o grupo.", { id: toastId });
        else if (undo) toast({ id: toastId, title: "Desfeito", description: row.name, duration: 2500 });
      } catch {
        toast.error("Falha de conexão. Tente de novo.", { id: toastId });
      }
    });
  }

  function act(row: StudentRow, status: "approved" | "rejected", from: HTMLElement | null) {
    // Mantém o foco no fluxo: o próximo cartão recebe o foco quando este sai da lista.
    const list = items();
    const i = from ? list.indexOf(from) : -1;
    const next = i >= 0 ? (list[i + 1] ?? list[i - 1]) : undefined;
    changeStatus(row, status);
    if (next) requestAnimationFrame(() => next.focus());
  }

  function onKeyDown(e: KeyboardEvent<HTMLElement>, row: StudentRow) {
    if (e.target !== e.currentTarget || e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target)) return;
    const key = e.key.toLowerCase();
    const list = items();
    const i = list.indexOf(e.currentTarget);
    if (key === "arrowdown" || key === "j") {
      e.preventDefault();
      list[i + 1]?.focus();
    } else if (key === "arrowup" || key === "k") {
      e.preventDefault();
      list[i - 1]?.focus();
    } else if (key === "a" && canApprove) {
      e.preventDefault();
      act(row, "approved", e.currentTarget);
    } else if (key === "r" && canReject) {
      e.preventDefault();
      act(row, "rejected", e.currentTarget);
    }
  }

  if (visible.length === 0) {
    return (
      <EmptyState
        title={filter === "pending" ? "Tudo em dia por aqui" : "Ninguém nesta lista"}
        description={filter === "pending" ? "Nenhum cadastro esperando aprovação." : undefined}
        icon={filter === "pending" ? <Check aria-hidden /> : undefined}
        className={variant === "compact" ? "p-4" : undefined}
      />
    );
  }

  if (variant === "compact") {
    return (
      <ul ref={listRef} className="divide-border/70 -my-1 flex flex-col divide-y">
        {visible.map((row) => (
          <li
            key={row.id}
            data-student-item
            tabIndex={0}
            onKeyDown={(e) => onKeyDown(e, row)}
            className="focus-visible:bg-accent/60 flex items-center gap-3 rounded-md px-1 py-2 outline-none"
          >
            <Avatar row={row} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{row.name}</p>
              <p className="text-muted-foreground text-xs">Cadastro em {row.createdLabel}</p>
            </div>
            <Button
              size="sm"
              onClick={(e) => act(row, "approved", e.currentTarget.closest("li"))}
              aria-label={`Aprovar ${row.name}`}
            >
              <Check aria-hidden /> <span className="hidden sm:inline">Aprovar</span>
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={(e) => act(row, "rejected", e.currentTarget.closest("li"))}
              aria-label={`Recusar ${row.name}`}
            >
              <X aria-hidden />
            </Button>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-muted-foreground hidden items-center gap-1.5 text-xs sm:flex">
        Atalhos no cartão selecionado:
        {canApprove ? (
          <>
            <Kbd>A</Kbd> aprovar
          </>
        ) : null}
        {canReject ? (
          <>
            <Kbd>R</Kbd> recusar
          </>
        ) : null}
        <Kbd>↑</Kbd>
        <Kbd>↓</Kbd> navegar
      </p>
      <ul ref={listRef} className="flex flex-col gap-3">
        {visible.map((row) => (
          <li
            key={row.id}
            id={`aluno-${row.id}`}
            data-student-item
            tabIndex={0}
            onKeyDown={(e) => onKeyDown(e, row)}
            aria-label={row.name}
            className={cn(
              "bg-card text-card-foreground group relative rounded-xl border p-4 shadow-sm transition-shadow outline-none",
              "focus-visible:ring-ring/60 focus-visible:border-ring focus-visible:ring-[3px]",
            )}
          >
            <div className="flex items-start gap-4">
              <Avatar row={row} />
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                  <span className="font-display text-lg leading-tight font-semibold">{row.name}</span>
                  {row.nickname ? <span className="text-muted-foreground text-sm italic">“{row.nickname}”</span> : null}
                  {row.roleLabel ? <Badge>{row.roleLabel}</Badge> : null}
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {row.cityLabel ? <Badge variant="secondary">{row.cityLabel}</Badge> : null}
                  {row.carpool ? <Badge variant="outline">Quer carona</Badge> : null}
                  {filter === "approved" && semesterId ? (
                    <Badge variant="outline" className={cn(!row.groupId && "border-dashed")}>
                      {row.groupId ? (groupName.get(row.groupId) ?? "Grupo") : "Sem grupo"}
                    </Badge>
                  ) : null}
                </div>
                <p className="text-muted-foreground mt-2 text-xs leading-relaxed break-words">
                  {[row.phoneLabel, row.email, `cadastro em ${row.createdLabel}`].filter(Boolean).join(" · ")}
                </p>
              </div>
              {row.whatsappUrl ? (
                <a
                  href={row.whatsappUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:bg-accent text-muted-foreground hover:text-foreground -mt-1 -mr-1 rounded-md p-2"
                  aria-label={`Abrir WhatsApp de ${row.name}`}
                >
                  <MessageCircle className="size-5" aria-hidden />
                </a>
              ) : null}
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-dashed pt-3">
              {canApprove ? (
                <Button size="sm" onClick={(e) => act(row, "approved", e.currentTarget.closest("li"))}>
                  <Check aria-hidden /> {filter === "rejected" ? "Aprovar mesmo assim" : "Aprovar"}
                  <Kbd className="bg-primary-foreground/15 text-primary-foreground ml-1 hidden border-transparent sm:inline-flex">
                    A
                  </Kbd>
                </Button>
              ) : null}
              {canReject ? (
                <Button size="sm" variant="outline" onClick={(e) => act(row, "rejected", e.currentTarget.closest("li"))}>
                  <X aria-hidden /> Recusar
                  <Kbd className="ml-1 hidden sm:inline-flex">R</Kbd>
                </Button>
              ) : null}
              {filter === "rejected" ? (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    const index = optimisticRows.findIndex((r) => r.id === row.id);
                    startTransition(async () => {
                      apply({ type: "status", id: row.id, status: "pending" });
                      const res = await updateStudentStatus(row.id, "pending");
                      if (res.ok) {
                        toast({
                          title: STATUS_DONE.pending,
                          description: row.name,
                          action: { label: "Desfazer", onClick: () => undoStatus(row, "rejected", index) },
                        });
                      } else toast.error(res.message ?? "Não foi possível salvar.");
                    });
                  }}
                >
                  <Undo2 aria-hidden /> Voltar para pendentes
                </Button>
              ) : null}
              {filter === "approved" && semesterId ? (
                <label className="flex items-center gap-2 text-sm">
                  <span className="text-muted-foreground">Grupo prático</span>
                  <NativeSelect
                    value={row.groupId ?? ""}
                    onChange={(e) => changeGroup(row, e.target.value || null)}
                    className="h-8 w-auto"
                  >
                    <option value="">Sem grupo</option>
                    {groups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                      </option>
                    ))}
                  </NativeSelect>
                </label>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Avatar({ row, size = "md" }: { row: StudentRow; size?: "sm" | "md" }) {
  return (
    <div
      className={cn(
        "bg-secondary text-secondary-foreground ring-background flex shrink-0 items-center justify-center overflow-hidden rounded-full border font-display font-semibold ring-2",
        size === "md" ? "size-14 text-lg" : "size-9 text-sm",
      )}
    >
      {row.avatarUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- URL assinada temporária
        <img src={row.avatarUrl} alt="" className="size-full object-cover" />
      ) : (
        <span aria-hidden>{row.initials}</span>
      )}
    </div>
  );
}
