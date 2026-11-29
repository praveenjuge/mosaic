/**
 * The dashboard's toasts. They live in this module's store; `Toaster`
 * (`@/components/ui/toaster`) renders them and each one disappears on its own.
 */

export type ToastMessage = {
  kind: "success" | "error" | "info";
  message: string;
};
export type Toast = ToastMessage & { id: number };

/** Errors stay longer: they often say what to do next. */
const DURATION_MS: Record<ToastMessage["kind"], number> = {
  success: 4000,
  info: 4000,
  error: 8000,
};
const MAX_TOASTS = 3;

let toasts: Toast[] = [];
let nextId = 0;
const listeners = new Set<() => void>();

function setToasts(next: Toast[]) {
  toasts = next;
  for (const listener of listeners) listener();
}

export function toast({ kind, message }: ToastMessage) {
  const id = ++nextId;
  setToasts([...toasts, { id, kind, message }].slice(-MAX_TOASTS));
  setTimeout(() => {
    setToasts(toasts.filter((item) => item.id !== id));
  }, DURATION_MS[kind]);
}

export function subscribeToToasts(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getToasts(): Toast[] {
  return toasts;
}
