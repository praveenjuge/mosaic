import { PageHeader } from "@/components/page-header";
import { Prose } from "@/components/prose";
import { legalDocuments } from "@/lib/content";
import { buildSeoMeta } from "@/lib/seo";
import { createFileRoute } from "@tanstack/react-router";

const legalTitle = "Legal Information";
const legalDescription = "We take your privacy and data seriously.";

export const Route = createFileRoute("/_public/legal")({
  component: LegalPage,
  head: () =>
    buildSeoMeta({
      title: legalTitle,
      description: legalDescription,
      path: "/legal",
    }),
});

function formatUpdated(value: string) {
  return new Date(value).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
}

function LegalPage() {
  return (
    <div className="legal page">
      <PageHeader title={legalTitle} description={legalDescription}>
        <nav aria-label="Documents">
          {legalDocuments.map((document) => (
            <a key={document.slug} href={`#${document.slug}`}>
              {document.title}
            </a>
          ))}
        </nav>
      </PageHeader>
      {legalDocuments.map((document) => (
        <section key={document.slug} id={document.slug}>
          <div>
            <h2 className="title">{document.title}</h2>
            <p className="muted">
              Last updated {formatUpdated(document.updatedAt)}
            </p>
          </div>
          <Prose html={document.contentHtml} compact />
        </section>
      ))}
    </div>
  );
}
