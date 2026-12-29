import {
  useEffect,
  useId,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from "react";

function menuItems(menu: HTMLElement) {
  return [
    ...menu.querySelectorAll<HTMLButtonElement>(
      "[role=menuitem]:not(:disabled)",
    ),
  ];
}

type Align = "start" | "end";

/** Below the trigger, lined up with its `align` edge, kept inside the viewport. */
function placeMenu(menu: HTMLElement, trigger: HTMLElement, align: Align) {
  const gap = 4;
  const margin = 8;
  const anchor = trigger.getBoundingClientRect();
  // Not its bounding box, which is smaller while the menu grows in.
  const { offsetWidth: width, offsetHeight: height } = menu;
  const viewportWidth = document.documentElement.clientWidth;
  const viewportHeight = document.documentElement.clientHeight;
  const below = anchor.bottom + gap;
  const top =
    below + height > viewportHeight - margin && anchor.top - gap - height > 0
      ? anchor.top - gap - height
      : below;
  const preferredLeft = align === "end" ? anchor.right - width : anchor.left;
  const left = Math.max(
    margin,
    Math.min(preferredLeft, viewportWidth - margin - width),
  );
  menu.style.top = `${top}px`;
  menu.style.left = `${left}px`;
}

/**
 * A button that opens a menu of `MenuItem`s. The menu is a native popover:
 * the browser handles light dismiss, Escape, and returning focus. Arrow keys
 * move between items; scrolling or resizing closes the menu.
 */
export function Menu({
  label,
  trigger,
  triggerClass,
  align = "start",
  className,
  children,
}: {
  /** What the button does, for screen readers. */
  label: string;
  trigger: ReactNode;
  triggerClass: string;
  align?: Align;
  className?: string;
  children: ReactNode;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = () => menuRef.current?.hidePopover();
    window.addEventListener("scroll", close, { capture: true, passive: true });
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("scroll", close, { capture: true });
      window.removeEventListener("resize", close);
    };
  }, [open]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        popoverTarget={id}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        className={triggerClass}
      >
        {trigger}
      </button>
      <div
        ref={menuRef}
        id={id}
        popover="auto"
        role="menu"
        aria-label={label}
        className={className}
        onToggle={(event) => {
          const menu = event.currentTarget;
          const isOpen = event.newState === "open";
          setOpen(isOpen);
          if (!isOpen) return;
          if (triggerRef.current) placeMenu(menu, triggerRef.current, align);
          menu.style.visibility = "";
          menuItems(menu)[0]?.focus();
        }}
        onBeforeToggle={(event) => {
          // Hidden until `onToggle` has measured and placed it.
          if (event.newState === "open") {
            event.currentTarget.style.visibility = "hidden";
          }
        }}
        onKeyDown={(event) => {
          const menu = event.currentTarget;
          if (event.key === "Tab") {
            menu.hidePopover();
            return;
          }
          const items = menuItems(menu);
          const index = items.indexOf(
            document.activeElement as HTMLButtonElement,
          );
          const next = {
            ArrowDown: items[(index + 1) % items.length],
            ArrowUp: items[(index - 1 + items.length) % items.length],
            Home: items[0],
            End: items.at(-1),
          }[event.key];
          if (next) {
            event.preventDefault();
            next.focus();
          }
        }}
      >
        {children}
      </div>
    </>
  );
}

/** Closes the menu, then runs `onClick`. */
export function MenuItem({ onClick, ...props }: ComponentProps<"button">) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={(event) => {
        event.currentTarget.closest<HTMLElement>("[popover]")?.hidePopover();
        onClick?.(event);
      }}
      {...props}
    />
  );
}
