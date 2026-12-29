import type { GuideLink as GuideLinkItem } from "@/lib/content";
import { Link } from "@tanstack/react-router";

function GuideIcon({ guide }: { guide: GuideLinkItem }) {
  return (["light", "dark"] as const).map((theme) => (
    <img
      key={theme}
      alt=""
      className={guide.wordmark ? "guide-icon wordmark" : "guide-icon"}
      data-theme={theme}
      src={`https://svgl.app/library/${(theme === "light" ? guide.svgLight : guide.svgDark) ?? guide.slug}.svg`}
      width={100}
      height={100}
      loading="lazy"
    />
  ));
}

export function GuideLink({
  guide,
  className,
}: {
  guide: GuideLinkItem;
  className: string;
}) {
  return (
    <Link
      to="/help/guides/$slug"
      params={{ slug: guide.slug }}
      className={className}
    >
      <GuideIcon guide={guide} />
      {guide.title}
    </Link>
  );
}

export const guidesTitle = "Framework guides";

export default function Guides({ guides }: { guides: GuideLinkItem[] }) {
  return (
    <ul className="guides">
      {guides.map((guide) => (
        <li key={guide.slug}>
          <GuideLink guide={guide} className="card" />
        </li>
      ))}
    </ul>
  );
}
