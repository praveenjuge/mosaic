import { SignUpLink } from "@/components/auth/auth-links";
import { ArrowRight } from "vadivam-react";

export default function CTA() {
  return (
    <section className="cta glow">
      <h2 className="heading">Let your website be its own preview</h2>
      <p className="lead">
        Add your first site in under a minute. It&apos;s free, no card needed.
      </p>
      <SignUpLink className="button lg" icon={<ArrowRight />}>
        Start for free
      </SignUpLink>
    </section>
  );
}
