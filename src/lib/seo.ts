import {
  author_name,
  website_description,
  website_name,
  website_subtitle,
} from "@/lib/constants";
import { imageEndpointUrl, siteUrl } from "@/lib/url";

type SeoConfig = {
  description?: string;
  path?: string;
  title?: string;
  type?: "article" | "website";
};

function pageTitle(title?: string) {
  return title
    ? `${title} - ${website_name} - ${website_subtitle}`
    : `${website_name} - ${website_subtitle}`;
}

/**
 * Meta tags that describe a page without naming its URL, so the root route
 * can give them to pages without a head of their own. The OG image is a
 * Mosaic screenshot of `path`.
 */
export function describePage({
  description = website_description,
  path = "/",
  title,
  type = "website",
}: SeoConfig = {}) {
  const image = imageEndpointUrl(siteUrl(path));
  const resolvedTitle = pageTitle(title);
  return [
    { title: resolvedTitle },
    { name: "description", content: description },
    { property: "og:title", content: resolvedTitle },
    { property: "og:description", content: description },
    { property: "og:type", content: type },
    { property: "og:image", content: image },
    { name: "twitter:card", content: "summary_large_image" },
    { name: "twitter:title", content: resolvedTitle },
    { name: "twitter:description", content: description },
    { name: "twitter:image", content: image },
  ];
}

/** A public page's meta tags and canonical link. */
export function buildSeoMeta(config: SeoConfig = {}) {
  const canonicalUrl = siteUrl(config.path ?? "/");
  return {
    meta: [
      ...describePage(config),
      { property: "og:url", content: canonicalUrl },
    ],
    links: [{ rel: "canonical", href: canonicalUrl }],
  };
}

/** Head for a content article: meta tags plus schema.org JSON-LD. */
export function buildArticleHead({
  path,
  title,
  description,
  schemaType,
  datePublished,
}: {
  path: string;
  title?: string;
  description?: string;
  schemaType: "Article" | "TechArticle";
  datePublished?: string;
}) {
  return {
    ...buildSeoMeta({ title, description, path, type: "article" }),
    scripts: [
      jsonLdScript({
        "@context": "https://schema.org",
        "@type": schemaType,
        headline: title,
        description,
        datePublished,
        url: siteUrl(path),
      }),
    ],
  };
}

/** Head for signed-in and sign-in pages, which search engines skip. */
export function buildPrivateHead(title: string) {
  return {
    meta: [
      { title: pageTitle(title) },
      { name: "robots", content: "noindex, nofollow" },
    ],
  };
}

/** A head script with schema.org data, safe to inline in the HTML. */
function jsonLdScript(data: Record<string, unknown>) {
  return {
    type: "application/ld+json",
    children: JSON.stringify(data).replaceAll("<", "\\u003c"),
  };
}

export function organizationJsonLdScript() {
  return jsonLdScript({
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    applicationCategory: "BusinessApplication",
    author: {
      "@type": "Person",
      name: author_name,
    },
    description: website_description,
    name: website_name,
    operatingSystem: "Web",
    url: siteUrl(),
  });
}
