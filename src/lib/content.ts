import { linkOptions } from "@tanstack/react-router";

export { default as guideLinks } from "virtual:mosaic-content/guideLinks";
export { default as helpCategories } from "virtual:mosaic-content/helpCategories";
export { default as legalDocuments } from "virtual:mosaic-content/legalDocuments";
export type {
  Guide,
  GuideLink,
  HelpArticle,
  HelpCategory,
  LegalDocument,
} from "./content-types";

/**
 * Content pages that other pages link to, for `<Link {...contentLinks.api}>`.
 * content-plugin.test.ts checks each one against src/content.
 */
export const contentLinks = {
  api: linkOptions({
    to: "/help/$slug",
    params: { slug: "use-the-mosaic-api" },
  }),
  testPreviews: linkOptions({
    to: "/help/$slug",
    params: { slug: "test-your-social-previews" },
  }),
  usageLimits: linkOptions({
    to: "/help/$slug",
    params: { slug: "understanding-usage-limits" },
  }),
  privacy: linkOptions({ to: "/legal", hash: "privacy-policy" }),
  terms: linkOptions({ to: "/legal", hash: "terms-of-service" }),
  refunds: linkOptions({ to: "/legal", hash: "refund-policy" }),
};
