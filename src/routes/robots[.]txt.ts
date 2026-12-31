import { authenticatedHomePath } from "@/lib/auth";
import { siteUrl } from "@/lib/url";
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/robots.txt")({
  server: {
    handlers: {
      GET: async () =>
        new Response(
          `User-agent: *\nAllow: /\nDisallow: ${authenticatedHomePath}\nDisallow: /_public\nSitemap: ${siteUrl("sitemap.xml")}\nHost: ${siteUrl()}\n`,
          {
            headers: {
              "Content-Type": "text/plain; charset=utf-8",
            },
          },
        ),
    },
  },
});
