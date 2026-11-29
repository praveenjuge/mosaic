import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

export function PageHeader({
  title,
  description,
  className,
  children,
}: {
  title: string;
  description?: ReactNode;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <header className={cn("flex flex-col gap-3", className)}>
      <h1 className="text-3xl font-semibold tracking-tight text-balance md:text-4xl">
        {title}
      </h1>
      {description ? (
        <p className="text-muted-foreground text-base text-balance md:text-lg">
          {description}
        </p>
      ) : null}
      {children}
    </header>
  );
}
