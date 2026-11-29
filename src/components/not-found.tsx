import { StatusPage } from "@/components/status-page";
import { Button } from "@/components/ui/button";
import { Link } from "@tanstack/react-router";
import { ArrowRight } from "vadivam-react";

const destinations = [
  { href: "/", label: "Home", description: "Generate Open Graph images" },
  { href: "/help", label: "Help", description: "Guides and how Mosaic works" },
  {
    href: "/sitemap.xml",
    label: "Sitemap",
    description: "All discoverable pages",
  },
  { href: "/robots.txt", label: "robots.txt", description: "Crawl rules" },
];

export function NotFound() {
  return (
    <StatusPage
      status="404"
      tone="brand"
      title="Page not found"
      description="The page you were looking for does not exist."
    >
      <ul className="mt-8 divide-y border-y">
        {destinations.map(({ href, label, description }) => (
          <li key={href}>
            <a
              href={href}
              className="group hover:bg-muted/50 -mx-2 flex items-center gap-3 rounded-md px-2 py-3 transition-colors"
            >
              <span className="flex-1">
                <span className="block text-sm font-medium">{label}</span>
                <span className="text-muted-foreground block text-sm">
                  {description}
                </span>
              </span>
              <ArrowRight
                className="text-muted-foreground size-4 transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </a>
          </li>
        ))}
      </ul>
      <Button asChild className="mt-8 self-start">
        <Link to="/">Return Home</Link>
      </Button>
    </StatusPage>
  );
}
