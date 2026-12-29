import { StatusPage } from "@/components/status-page";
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
      <ul className="link-list divided">
        {destinations.map(({ href, label, description }) => (
          <li key={href}>
            <a href={href}>
              <span>
                <span className="medium">{label}</span>
                <span className="muted">{description}</span>
              </span>
              <ArrowRight size={16} aria-hidden="true" />
            </a>
          </li>
        ))}
      </ul>
      <Link to="/" className="button">
        Return Home
      </Link>
    </StatusPage>
  );
}
