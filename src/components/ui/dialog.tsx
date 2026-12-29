import {
  useId,
  useLayoutEffect,
  useRef,
  type MouseEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { XIcon } from "vadivam-react";

/** Whether a click on the dialog landed outside its box, on the backdrop. */
function isBackdropClick(event: MouseEvent<HTMLDialogElement>) {
  if (event.target !== event.currentTarget) return false;
  const rect = event.currentTarget.getBoundingClientRect();
  return (
    event.clientX < rect.left ||
    event.clientX > rect.right ||
    event.clientY < rect.top ||
    event.clientY > rect.bottom
  );
}

/**
 * A modal native `<dialog>`, which brings the focus trap, Escape, inert
 * background, and top layer. Render it only while it's open. Escape, the
 * close button, and a click on the backdrop ask the owner to close it;
 * closing returns focus to the element that opened it. It renders into
 * `<body>`, so it doesn't inherit styles from where it's used (a table
 * cell's `nowrap`).
 *
 * `alert` is for confirmations, which need an answer: a click on the
 * backdrop doesn't close them, and they have no close button, so give them a
 * `<footer>` with Cancel.
 */
export function Dialog({
  title,
  description,
  alert = false,
  className,
  onClose,
  children,
}: {
  title: ReactNode;
  description: ReactNode;
  alert?: boolean;
  className?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    return () => {
      // `close()`, unlike removing the element, restores focus.
      if (dialog.open) dialog.close();
    };
  }, []);

  return createPortal(
    <dialog
      ref={ref}
      role={alert ? "alertdialog" : undefined}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      className={className}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      // Browsers may close it themselves after repeated Escape presses. The
      // event arrives later, so it is stale if the dialog has reopened since
      // (as when development's StrictMode remounts it).
      onClose={(event) => {
        if (!event.currentTarget.open) onClose();
      }}
      onClick={(event) => {
        if (!alert && isBackdropClick(event)) onClose();
      }}
    >
      <header>
        <h2 id={titleId}>{title}</h2>
        <p id={descriptionId} className="muted">
          {description}
        </p>
      </header>
      {children}
      {alert ? null : (
        <button
          type="button"
          className="button ghost icon-only"
          onClick={onClose}
        >
          <XIcon />
          <span className="sr-only">Close</span>
        </button>
      )}
    </dialog>,
    document.body,
  );
}
