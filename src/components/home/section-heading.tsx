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
    <div className="flex max-w-2xl flex-col gap-3">
      <p className="text-brand text-sm font-medium">{eyebrow}</p>
      <h2 className="text-3xl font-semibold tracking-tight text-balance md:text-4xl">
        {title}
      </h2>
      {description ? (
        <p className="text-muted-foreground text-base text-balance">
          {description}
        </p>
      ) : null}
    </div>
  );
}
