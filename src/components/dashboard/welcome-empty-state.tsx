import { AddWebsiteForm } from "./add-website-form";

const steps = [
  "Add your website's hostname below.",
  "Mosaic screenshots your home page right away.",
  "Paste the meta tags it gives you into your pages.",
];

export default function WelcomeEmptyState() {
  return (
    <div className="welcome">
      <div className="card">
        <span className="badge small">Getting started</span>
        <h1 className="title">Welcome to Mosaic</h1>
        <p className="muted">
          Generate beautiful Open Graph images for your websites automatically.
          Add your first website to get started.
        </p>
        <ol>
          {steps.map((step, index) => (
            <li key={step}>
              <span className="step-number">{index + 1}</span>
              {step}
            </li>
          ))}
        </ol>
        <AddWebsiteForm submitLabel="Add Website & Generate OG Images" />
      </div>
    </div>
  );
}
