import { GLOBAL_IMAGE_TTL_DAYS, OG_IMAGE_SIZE_LABEL } from "@/lib/constants";
import {
  type VadivamIcon,
  ChartNoAxesColumn,
  Code,
  Globe,
  RefreshCcw,
  ScanEye,
  ShieldCheck,
} from "vadivam-react";
import { SectionHeading } from "./section-heading";
import { landingSections } from "./sections";

interface Feature {
  icon: VadivamIcon;
  title: string;
  description: string;
}

const FEATURES: Feature[] = [
  {
    icon: ScanEye,
    title: "Automatic screenshots",
    description: `The first request for a page captures it at ${OG_IMAGE_SIZE_LABEL}. No templates to design or keep in sync.`,
  },
  {
    icon: Code,
    title: "One meta tag",
    description:
      "Point og:image at your Mosaic link. It works with any framework, CMS, or static site.",
  },
  {
    icon: RefreshCcw,
    title: "Always current",
    description: `Images refresh every ${GLOBAL_IMAGE_TTL_DAYS} days on their own, or regenerate any page from the dashboard.`,
  },
  {
    icon: ShieldCheck,
    title: "Clean captures",
    description:
      "Cookie banners, chat widgets, and trackers are left out, so the shot shows your page.",
  },
  {
    icon: Globe,
    title: "Served from the edge",
    description:
      "Images are cached on Cloudflare's network, close to every crawler that asks for them.",
  },
  {
    icon: ChartNoAxesColumn,
    title: "Usage at a glance",
    description:
      "See image requests, cache hits, and your most-shared pages for every website.",
  },
];

export default function FeaturesBenefits() {
  return (
    <section id={landingSections.features} className="features">
      <SectionHeading
        eyebrow="Features"
        title="Everything a link preview needs"
        description="Your website already looks great. Mosaic turns it into the image people see when your links are shared."
      />
      <ul>
        {FEATURES.map(({ icon: Icon, title, description }) => (
          <li key={title}>
            <span>
              <Icon size={16} aria-hidden="true" />
            </span>
            <h3>{title}</h3>
            <p className="relaxed">{description}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
