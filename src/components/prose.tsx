/** Rendered content Markdown. */
export function Prose({
  html,
  compact = false,
}: {
  html: string;
  compact?: boolean;
}) {
  // Build-time HTML from the repo's own Markdown (content-plugin.ts), never request input. nosemgrep
  return (
    <div
      className={compact ? "prose compact" : "prose"}
      // nosemgrep: build-time HTML, see above.
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
