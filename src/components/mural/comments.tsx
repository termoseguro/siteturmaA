"use client";

import { startTransition, useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { SendHorizontal, Trash2 } from "lucide-react";

import { useIdempotentAction } from "@/components/admin/use-idempotent-action";
import { FormMessage } from "@/components/forms/form-message";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/lib/toast";
import { addComment, deleteComment } from "@/server/actions/mural";

export type CommentItem = {
  id: string;
  authorName: string;
  authorAvatar: string | null;
  body: string;
  when: string;
  createdAt: string;
  canDelete: boolean;
  own: boolean;
};

/** Tempo para "Desfazer" antes de apagar de verdade (igual à duração do toast). */
const UNDO_MS = 5000;
const NETWORK_ERROR = "Não foi possível apagar. Confira sua internet e tente de novo.";

/**
 * Apagar comentário: some na hora e o toast oferece "Desfazer". O pedido ao servidor só sai
 * quando o tempo de desfazer acaba (ou ao sair da tela), então desfazer não precisa recriar
 * nada no banco e funciona também para o dono do post e a representação.
 */
export function CommentList({ comments }: { comments: CommentItem[] }) {
  const [hidden, setHidden] = useState<ReadonlySet<string>>(() => new Set());
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  const unhide = useCallback((id: string) => {
    setHidden((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  }, []);

  const commit = useCallback(
    async (id: string) => {
      timers.current.delete(id);
      try {
        const res = await deleteComment(id);
        if (!res.ok) {
          unhide(id);
          toast.error(res.message ?? NETWORK_ERROR);
        }
      } catch {
        unhide(id);
        toast.error(NETWORK_ERROR);
      }
    },
    [unhide],
  );

  // Saiu da tela antes do fim do "Desfazer": apaga na hora o que ficou pendente.
  useEffect(() => {
    const pending = timers.current;
    return () => {
      for (const [id, t] of pending) {
        clearTimeout(t);
        void deleteComment(id);
      }
      pending.clear();
    };
  }, []);

  function remove(c: CommentItem) {
    if (timers.current.has(c.id)) return;
    setHidden((prev) => new Set(prev).add(c.id));
    timers.current.set(
      c.id,
      setTimeout(() => void commit(c.id), UNDO_MS),
    );
    toast.success(c.own ? "Seu comentário foi apagado." : "Comentário apagado.", {
      id: `comment-${c.id}`,
      duration: UNDO_MS,
      action: {
        label: "Desfazer",
        onClick: () => {
          const t = timers.current.get(c.id);
          if (!t) return;
          clearTimeout(t);
          timers.current.delete(c.id);
          unhide(c.id);
        },
      },
    });
  }

  const visible = comments.filter((c) => !hidden.has(c.id));
  if (!visible.length) {
    return <p className="text-muted-foreground px-1 text-sm">Seja a primeira pessoa a comentar.</p>;
  }
  return (
    <ul className="flex flex-col gap-3">
      {visible.map((c) => (
        <li key={c.id} className="flex gap-2.5">
          <Avatar name={c.authorName} src={c.authorAvatar} size="sm" decorative />
          <div className="min-w-0 flex-1">
            <div className="bg-muted rounded-2xl rounded-tl-md px-3.5 py-2.5">
              <p className="text-sm font-bold">{c.own ? "Você" : c.authorName}</p>
              <p className="text-sm whitespace-pre-line text-pretty [overflow-wrap:anywhere]">{c.body}</p>
            </div>
            <div className="text-muted-foreground mt-0.5 flex items-center gap-2 px-2 text-xs">
              <time dateTime={c.createdAt}>{c.when}</time>
              {c.canDelete ? (
                <button
                  type="button"
                  onClick={() => remove(c)}
                  aria-label={c.own ? "Apagar seu comentário" : `Apagar comentário de ${c.authorName}`}
                  className="hover:text-destructive focus-visible:ring-ring/40 -my-1 inline-flex min-h-11 items-center gap-1 rounded-lg px-2 font-semibold outline-none focus-visible:ring-[3px]"
                >
                  <Trash2 className="size-3" aria-hidden /> Apagar
                </button>
              ) : null}
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function CommentForm({ postId }: { postId: string }) {
  const [state, action, pending] = useIdempotentAction(addComment);
  const ref = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok) ref.current?.reset();
  }, [state]);

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(() => action(formData));
  }

  return (
    <form ref={ref} onSubmit={onSubmit} className="flex flex-col gap-2">
      <input type="hidden" name="post_id" value={postId} />
      <div className="flex items-end gap-2">
        <label htmlFor="comment" className="sr-only">
          Comentário
        </label>
        <Textarea id="comment" name="body" rows={1} maxLength={500} required placeholder="Escreva um comentário" className="min-h-11 flex-1 resize-none" />
        <Button type="submit" size="icon" disabled={pending} aria-label="Enviar comentário">
          <SendHorizontal aria-hidden />
        </Button>
      </div>
      {state.ok ? null : <FormMessage state={state} />}
    </form>
  );
}
