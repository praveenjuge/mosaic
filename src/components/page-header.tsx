import type { ReactNode } from "react";

export function PageHeader({
  title,
  description,
  children,
}: {
  title: string;
  description?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="page-header">
      <h1 className="heading">{title}</h1>
      {description ? <p className="lead">{description}</p> : null}
      {children}
    </header>
  );
}
