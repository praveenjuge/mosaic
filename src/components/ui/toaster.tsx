import { getToasts, subscribeToToasts, type Toast } from "@/lib/toast";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { CircleCheckIcon, InfoIcon, OctagonXIcon } from "vadivam-react";

const icons: Record<Toast["kind"], React.ReactNode> = {
  success: <CircleCheckIcon size={16} color="var(--brand)" />,
  info: <InfoIcon size={16} color="var(--muted-foreground)" />,
  error: <OctagonXIcon size={16} color="var(--destructive)" />,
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
      className="toasts"
    >
      {toasts.map(({ id, kind, message }) => (
        <li key={id} role={kind === "error" ? "alert" : "status"}>
          {icons[kind]}
          <span>{message}</span>
        </li>
      ))}
    </ol>
  );
}
