import { cn } from "@/lib/utils";

/** Rendered content Markdown. */
export function Prose({
  html,
  className,
}: {
  html: string;
  className?: string;
}) {
  // Build-time HTML from the repo's own Markdown (content-plugin.ts), never request input. nosemgrep
  return (
    <div
      className={cn(
        "prose prose-neutral dark:prose-invert prose-headings:font-semibold prose-headings:tracking-tight prose-h2:mt-10 prose-h2:text-xl prose-a:underline-offset-4 prose-code:before:content-none prose-code:after:content-none prose-pre:rounded-xl prose-pre:border max-w-none [&_pre]:overflow-x-auto",
        className,
      )}
      // nosemgrep: build-time HTML, see above.
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
