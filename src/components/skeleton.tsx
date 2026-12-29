/** A pulsing block in place of content that is still loading. */
export function Skeleton({
  height,
  width = "100%",
}: {
  height: string;
  width?: string;
}) {
  return <div className="skeleton" style={{ height, width }} />;
}
