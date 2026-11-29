import { cn } from "@/lib/utils";
import * as React from "react";

/** `focus-within`, so an `InputGroup` lights up while its input has focus. */
const box =
  "border-input focus-within:border-ring focus-within:ring-ring/50 aria-invalid:border-destructive dark:aria-invalid:border-destructive/50 dark:bg-input/30 h-8 rounded-lg border focus-within:ring-3";

/**
 * `bare` drops the box (border, background, height, padding, focus ring) for
 * inputs inside a styled container, which set their own size instead.
 */
function Input({
  className,
  type,
  bare = false,
  ...props
}: React.ComponentProps<"input"> & { bare?: boolean }) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "file:text-foreground placeholder:text-muted-foreground disabled:bg-input/50 aria-invalid:ring-destructive/20 dark:disabled:bg-input/80 dark:aria-invalid:ring-destructive/40 w-full min-w-0 bg-transparent py-1 text-base transition-colors outline-none file:inline-flex file:h-6 file:border-0 file:bg-transparent file:text-sm file:font-medium disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:ring-3 md:text-sm",
        !bare && [box, "px-2.5"],
        className,
      )}
      {...props}
    />
  );
}

/** An input's box around a `bare` input and the text beside it. */
function InputGroup({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="input-group"
      className={cn(box, "flex items-center", className)}
      {...props}
    />
  );
}

export { Input, InputGroup };
