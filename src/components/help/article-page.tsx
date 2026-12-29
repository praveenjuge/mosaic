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
    <article className="article page">
      <nav aria-label="Breadcrumb">
        <Link to="/help">Help</Link>
        <ChevronRight size={14} aria-hidden="true" />
        <span>{eyebrow}</span>
      </nav>
      <PageHeader title={title} description={description} />
      <Prose html={html} />
      {footer ? <aside>{footer}</aside> : null}
    </article>
  );
}
