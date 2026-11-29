/**
 * `toast.success/error/info` for the dashboard. Toasts live in this module's
 * store; `Toaster` (`@/components/ui/toaster`) renders them and each one
 * disappears on its own.
 */

export type ToastKind = "success" | "error" | "info";
export type Toast = { id: number; kind: ToastKind; message: string };

/** Errors stay longer: they often say what to do next. */
const DURATION_MS: Record<ToastKind, number> = {
  success: 4000,
  info: 4000,
  error: 8000,
};
/** Older toasts give way once this many are showing. */
const MAX_TOASTS = 3;

let toasts: Toast[] = [];
let nextId = 0;
const listeners = new Set<() => void>();

function setToasts(next: Toast[]) {
  toasts = next;
  for (const listener of listeners) listener();
}

export function dismissToast(id: number) {
  setToasts(toasts.filter((toast) => toast.id !== id));
}

function show(kind: ToastKind, message: string) {
  const id = ++nextId;
  setToasts([...toasts, { id, kind, message }].slice(-MAX_TOASTS));
  setTimeout(() => {
    dismissToast(id);
  }, DURATION_MS[kind]);
}

export const toast = {
  success: (message: string) => {
    show("success", message);
  },
  error: (message: string) => {
    show("error", message);
  },
  info: (message: string) => {
    show("info", message);
  },
};

export function subscribeToToasts(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getToasts(): Toast[] {
  return toasts;
}
