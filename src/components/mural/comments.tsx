"use client";

import { startTransition, useEffect, useRef, useTransition, type FormEvent } from "react";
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

export function CommentList({ comments }: { comments: CommentItem[] }) {
  const [pending, startDelete] = useTransition();
  if (!comments.length) {
    return <p className="text-muted-foreground px-1 text-sm">Seja a primeira pessoa a comentar.</p>;
  }
  return (
    <ul className="flex flex-col gap-3">
      {comments.map((c) => (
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
                  disabled={pending}
                  onClick={() =>
                    startDelete(async () => {
                      const res = await deleteComment(c.id);
                      if (!res.ok) toast.error(res.message ?? "Não deu certo.");
                    })
                  }
                  className="hover:text-destructive inline-flex min-h-8 items-center gap-1 font-semibold"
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
