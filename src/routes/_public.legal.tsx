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
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-10">
      <PageHeader title={legalTitle} description={legalDescription}>
        <nav aria-label="Documents" className="mt-2 flex flex-wrap gap-2">
          {legalDocuments.map((document) => (
            <a
              key={document.slug}
              href={`#${document.slug}`}
              className="text-muted-foreground hover:text-foreground hover:bg-muted rounded-full border px-3 py-1 text-sm transition-colors"
            >
              {document.title}
            </a>
          ))}
        </nav>
      </PageHeader>
      {legalDocuments.map((document) => (
        <section
          key={document.slug}
          id={document.slug}
          className="flex flex-col gap-6 border-t pt-10"
        >
          <div className="flex flex-col gap-1">
            <h2 className="text-2xl font-semibold tracking-tight">
              {document.title}
            </h2>
            <p className="text-muted-foreground text-sm">
              Last updated {formatUpdated(document.updatedAt)}
            </p>
          </div>
          <Prose html={document.contentHtml} className="prose-sm" />
        </section>
      ))}
    </div>
  );
}
