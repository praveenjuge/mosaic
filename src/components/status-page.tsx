import type { ReactNode } from "react";

/** A full-page message, such as a 404 or an error. */
export function StatusPage({
  status,
  tone,
  title,
  description,
  children,
}: {
  status: string;
  tone: "brand" | "destructive";
  title: string;
  description: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="status-page">
      <p style={{ color: `var(--${tone})` }}>{status}</p>
      <h1 className="title">{title}</h1>
      <p className="muted">{description}</p>
      {children}
    </div>
  );
}
