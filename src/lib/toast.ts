/**
 * Store mínima de toasts (sem lib externa). Funciona em qualquer Client Component:
 *
 *   toast({ title: "Aprovado", action: { label: "Desfazer", onClick: desfazer } });
 *
 * O <Toaster /> (src/components/ui/toaster.tsx) lê esta store com useSyncExternalStore
 * e cuida do tempo de vida de cada toast. Basta montá-lo uma vez no layout.
 */

export type ToastVariant = "default" | "success" | "error";

export type ToastAction = {
  label: string;
  onClick: () => void;
};

export type Toast = {
  id: string;
  title: string;
  description?: string;
  variant: ToastVariant;
  action?: ToastAction;
  /** Em milissegundos. 0 = só fecha manualmente. */
  duration: number;
  createdAt: number;
};

export type ToastInput = Omit<Partial<Toast>, "id" | "createdAt" | "title"> & { title: string; id?: string };

const MAX_TOASTS = 3;
const DEFAULT_DURATION = 5000;

let toasts: Toast[] = [];
const listeners = new Set<() => void>();
let counter = 0;

function emit() {
  for (const l of listeners) l();
}

export function subscribeToasts(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getToasts(): Toast[] {
  return toasts;
}

const EMPTY: Toast[] = [];
export function getServerToasts(): Toast[] {
  return EMPTY;
}

/** Mostra um toast e devolve o id (útil para fechar depois). Reusar o id substitui o toast. */
export function toast(input: ToastInput): string {
  const id = input.id ?? `t${Date.now().toString(36)}${(counter++).toString(36)}`;
  const next: Toast = {
    variant: "default",
    duration: DEFAULT_DURATION,
    ...input,
    id,
    createdAt: Date.now(),
  };
  toasts = [...toasts.filter((t) => t.id !== id), next].slice(-MAX_TOASTS);
  emit();
  return id;
}

toast.success = (title: string, rest: Omit<ToastInput, "title" | "variant"> = {}) =>
  toast({ ...rest, title, variant: "success" });
toast.error = (title: string, rest: Omit<ToastInput, "title" | "variant"> = {}) =>
  toast({ ...rest, title, variant: "error", duration: rest.duration ?? 7000 });

export function dismissToast(id?: string) {
  toasts = id ? toasts.filter((t) => t.id !== id) : [];
  emit();
}
