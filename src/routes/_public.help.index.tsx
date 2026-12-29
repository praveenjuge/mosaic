import Guides, { guidesTitle } from "@/components/help/guides";
import { PageHeader } from "@/components/page-header";
import { author_x_url, support_email } from "@/lib/constants";
import { guideLinks, helpCategories, type HelpCategory } from "@/lib/content";
import { buildSeoMeta } from "@/lib/seo";
import { createFileRoute, Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { ChevronRight, Mail } from "vadivam-react";

const helpTitle = "Help & Support";
const helpDescription =
  "Find solutions to common issues and get help with troubleshooting.";

export const Route = createFileRoute("/_public/help/")({
  head: () =>
    buildSeoMeta({
      title: helpTitle,
      description: helpDescription,
      path: "/help",
    }),
  component: HelpPage,
});

function HelpSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="help-section">
      <h2 className="muted">{title}</h2>
      {children}
    </section>
  );
}

function CategoryList({ category }: { category: HelpCategory }) {
  return (
    <HelpSection title={category.category}>
      <ul className="card link-list divided">
        {category.entries.map((entry) => (
          <li key={entry.slug}>
            <Link to="/help/$slug" params={{ slug: entry.slug }}>
              <div>
                <p className="medium">{entry.title}</p>
                {entry.description ? (
                  <p className="truncate muted">{entry.description}</p>
                ) : null}
              </div>
              <ChevronRight size={16} aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </HelpSection>
  );
}

function ContactSection() {
  return (
    <section className="contact">
      <div>
        <h2>Still need help?</h2>
        <p className="muted">
          Can&apos;t find what you&apos;re looking for? Get in touch with
          support.
        </p>
      </div>
      <div>
        <a href={`mailto:${support_email}`} className="button">
          <Mail />
          Email support
        </a>
        <a
          href={author_x_url}
          target="_blank"
          rel="noopener noreferrer"
          className="button outline"
        >
          Message on X
        </a>
      </div>
    </section>
  );
}

function HelpPage() {
  return (
    <div className="page">
      <PageHeader title={helpTitle} description={helpDescription} />
      <HelpSection title={guidesTitle}>
        <Guides guides={guideLinks} />
      </HelpSection>
      {helpCategories.map((category) => (
        <CategoryList key={category.category} category={category} />
      ))}
      <ContactSection />
    </div>
  );
}
