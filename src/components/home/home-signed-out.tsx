import { SignUpLink } from "@/components/auth/auth-links";
import CTA from "@/components/home/cta";
import FAQ from "@/components/home/faq";
import { support_email } from "@/lib/constants";
import { Link } from "@tanstack/react-router";
import { ArrowRight } from "vadivam-react";
import FeaturesBenefits from "./features-benefits";
import HowItWorks from "./how-it-works";
import OGImageDemo from "./og-image-demo";
import { SectionHeading } from "./section-heading";
import { landingSections } from "./sections";

function HeroSection() {
  return (
    <section className="hero glow">
      <p className="pill">
        <span className="dot" aria-hidden="true" />
        Open Graph images, automated
      </p>
      <h1>
        Instant beautiful OG images{" "}
        <span className="muted">from your website.</span>
      </h1>
      <p className="lead">
        Mosaic screenshots your pages and serves them as link previews for X,
        LinkedIn, Slack, and everywhere else. One meta tag, no design work.
      </p>
      <div className="actions">
        <SignUpLink className="button lg" icon={<ArrowRight />}>
          Start for free
        </SignUpLink>
        <Link
          to="/"
          hash={landingSections.howItWorks}
          className="button outline lg"
        >
          See how it works
        </Link>
      </div>
    </section>
  );
}

function FAQSection() {
  return (
    <section id="faq" className="faq">
      <SectionHeading
        eyebrow="FAQ"
        title="Questions, answered"
        description={
          <>
            Can&apos;t find what you need? Browse the{" "}
            <Link to="/help" className="link">
              help center
            </Link>{" "}
            or{" "}
            <a href={`mailto:${support_email}`} className="link">
              email us
            </a>
            .
          </>
        }
      />
      <FAQ />
    </section>
  );
}

export default function HomeSignedOut() {
  return (
    <div className="home">
      <div>
        <HeroSection />
        <OGImageDemo />
      </div>
      <FeaturesBenefits />
      <HowItWorks />
      <FAQSection />
      <CTA />
    </div>
  );
}
