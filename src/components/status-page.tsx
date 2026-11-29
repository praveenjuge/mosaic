import { cn } from "@/lib/utils";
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
    <div className="mx-auto flex min-h-[60vh] w-full max-w-md flex-col justify-center px-4 py-16">
      <p
        className={cn(
          "font-mono text-sm font-medium",
          tone === "brand" ? "text-brand" : "text-destructive",
        )}
      >
        {status}
      </p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight">{title}</h1>
      <p className="text-muted-foreground mt-3">{description}</p>
      {children}
    </div>
  );
}
