import {
  getToasts,
  subscribeToToasts,
  type Toast,
  type ToastKind,
} from "@/lib/toast";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { CircleCheckIcon, InfoIcon, OctagonXIcon } from "vadivam-react";

const icons: Record<ToastKind, React.ReactNode> = {
  success: <CircleCheckIcon className="text-brand size-4 shrink-0" />,
  info: <InfoIcon className="text-muted-foreground size-4 shrink-0" />,
  error: <OctagonXIcon className="text-destructive size-4 shrink-0" />,
};

const noToasts: Toast[] = [];

/**
 * Shows the toasts from `@/lib/toast` in the bottom-right corner. The list is
 * a manual popover, so it sits in the top layer, above an open dialog.
 */
export function Toaster() {
  const toasts = useSyncExternalStore(
    subscribeToToasts,
    getToasts,
    () => noToasts,
  );
  const list = useRef<HTMLOListElement>(null);
  const newest = toasts.at(-1)?.id;

  useEffect(() => {
    const element = list.current;
    if (!element) return;
    // Showing it again moves it above a dialog opened since the last toast.
    if (element.matches(":popover-open")) element.hidePopover();
    if (newest !== undefined) element.showPopover();
  }, [newest]);

  return (
    <ol
      ref={list}
      popover="manual"
      aria-label="Notifications"
      className="inset-auto right-4 bottom-4 m-0 flex w-90 max-w-[calc(100vw-2rem)] flex-col gap-2 overflow-visible border-0 bg-transparent p-0"
    >
      {toasts.map(({ id, kind, message }) => (
        <li
          key={id}
          role={kind === "error" ? "alert" : "status"}
          className="bg-popover text-popover-foreground flex items-start gap-2 rounded-lg border p-4 text-sm shadow-lg transition-[opacity,translate] duration-200 starting:translate-y-2 starting:opacity-0"
        >
          {icons[kind]}
          <span className="leading-4">{message}</span>
        </li>
      ))}
    </ol>
  );
}
