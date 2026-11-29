import { PageHeader } from "@/components/page-header";
import { Prose } from "@/components/prose";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { ChevronRight } from "vadivam-react";

export function ArticlePage({
  title,
  eyebrow,
  description,
  html,
  footer,
}: {
  title: string;
  eyebrow: string;
  description?: ReactNode;
  html: string;
  footer?: string;
}) {
  return (
    <article className="mx-auto flex w-full max-w-2xl flex-col">
      <nav
        aria-label="Breadcrumb"
        className="text-muted-foreground flex items-center gap-1 text-sm"
      >
        <Link to="/help" className="hover:text-foreground transition-colors">
          Help
        </Link>
        <ChevronRight className="size-3.5" aria-hidden="true" />
        <span>{eyebrow}</span>
      </nav>
      <PageHeader
        title={title}
        description={description}
        className="mt-6 border-b pb-8"
      />
      <Prose html={html} className="mt-8" />
      {footer ? (
        <aside className="bg-surface text-muted-foreground mt-12 rounded-xl border p-4 text-sm">
          {footer}
        </aside>
      ) : null}
    </article>
  );
}
