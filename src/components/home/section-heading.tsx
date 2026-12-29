import type { ReactNode } from "react";

export function SectionHeading({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description?: ReactNode;
}) {
  return (
    <div className="section-heading">
      <p>{eyebrow}</p>
      <h2 className="heading">{title}</h2>
      {description ? <p className="lead">{description}</p> : null}
    </div>
  );
}
