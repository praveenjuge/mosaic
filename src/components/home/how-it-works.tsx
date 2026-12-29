import { imageEndpointUrl } from "@/lib/url";
import { SectionHeading } from "./section-heading";
import { landingSections } from "./sections";

const steps = [
  {
    title: "Add your website",
    description:
      "Sign up and enter your domain. Mosaic captures your home page right away.",
  },
  {
    title: "Add one meta tag",
    description:
      "Point og:image at your Mosaic link. Each page's address goes in the url parameter.",
  },
  {
    title: "Share your links",
    description:
      "When a link is shared, its crawler gets a screenshot of that page, cached and refreshed for you.",
  },
];

function MetaTagSnippet() {
  const useUrl = imageEndpointUrl("https://example.com");
  return (
    <figure className="snippet">
      <figcaption>
        <i className="dot" />
        <i className="dot" />
        <i className="dot" />
        <span>index.html</span>
      </figcaption>
      <pre>
        <code>
          <span className="punctuation">&lt;head&gt;</span>
          {"\n  "}
          <span className="punctuation">&lt;</span>
          <span className="tag">meta</span>
          {"\n    "}
          <span className="attribute">property</span>
          <span className="punctuation">=</span>
          <span className="value">&quot;og:image&quot;</span>
          {"\n    "}
          <span className="attribute">content</span>
          <span className="punctuation">=</span>
          <span className="value">&quot;{useUrl}&quot;</span>
          {"\n  "}
          <span className="punctuation">/&gt;</span>
          {"\n"}
          <span className="punctuation">&lt;/head&gt;</span>
        </code>
      </pre>
    </figure>
  );
}

export default function HowItWorks() {
  return (
    <section id={landingSections.howItWorks} className="how-it-works">
      <div>
        <SectionHeading
          eyebrow="How it works"
          title="Live in about a minute"
          description="No build step, no image templates, no API keys."
        />
        <ol>
          {steps.map((step, index) => (
            <li key={step.title}>
              <span className="step-number">{index + 1}</span>
              <div>
                <h3>{step.title}</h3>
                <p className="relaxed">{step.description}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
      <MetaTagSnippet />
    </section>
  );
}
