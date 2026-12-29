import { Skeleton } from "@/components/skeleton";
import { LoadingSpinner } from "@/components/spinner";
import type { DemoPreview, DemoResponse } from "@/lib/types";
import { useState, type FormEvent } from "react";
import { Globe } from "vadivam-react";

type Preview = { title: string; description: string; url: string };

/** An image URL, plus resized copies when it's one of the bundled examples. */
type PreviewImage = { src: string; srcSet?: string };

interface PreviewCardProps {
  label: string;
  isLoading: boolean;
  image: PreviewImage;
  alt: string;
  preview: Preview;
  /** The first card's image is the largest paint on phones. */
  priority?: boolean;
  highlight?: boolean;
}

/** A link preview as a social feed shows it: image, title, and domain. */
function PreviewCard({
  label,
  isLoading,
  image,
  alt,
  preview,
  priority = false,
  highlight = false,
}: PreviewCardProps) {
  return (
    <figure className="preview">
      <figcaption>
        <span
          aria-hidden="true"
          className={highlight ? "dot" : "dot subdued"}
        />
        {label}
      </figcaption>
      <div className="card">
        <div className="image">
          <div className="skeleton" />
          {isLoading ? null : (
            <img
              src={image.src}
              srcSet={image.srcSet}
              // Cards sit side by side from `md` up, in a `max-w-5xl` row.
              sizes={
                image.srcSet
                  ? "(min-width: 768px) 480px, calc(100vw - 32px)"
                  : undefined
              }
              fetchPriority={priority ? "high" : undefined}
              // The second card sits below the fold on phones, where it
              // would compete with the first for a slow connection.
              loading={priority ? undefined : "lazy"}
              decoding="async"
              alt={alt}
              width={600}
              height={314}
            />
          )}
        </div>
        <div className="text">
          {isLoading ? (
            <>
              <Skeleton height="0.75rem" width="33.3333%" />
              <Skeleton height="1rem" width="75%" />
              <Skeleton height="2rem" />
            </>
          ) : (
            <>
              <p className="truncate muted">{preview.url}</p>
              <p className="clamp title-line">{preview.title}</p>
              <p className="clamp muted">{preview.description}</p>
            </>
          )}
        </div>
      </div>
    </figure>
  );
}

const defaultPreview: Preview = {
  title: "To Use or Not to Use Auto Layout in Figma",
  description:
    "The debate on whether or not to use Auto Layout in Figma is a hot topic that frequently surfaces on Twitter. Based on my experience with this…",
  url: "praveenjuge.com",
};

const exampleOriginalImage: PreviewImage = {
  src: "/images/original-example-og-864w-2b3240f3.webp",
  srcSet:
    "/images/original-example-og-432w-6e96ba9e.webp 432w, /images/original-example-og-864w-2b3240f3.webp 864w",
};
const exampleMosaicImage: PreviewImage = {
  src: "/images/mosaic-example-og-864w-a55bc7b7.webp",
  srcSet:
    "/images/mosaic-example-og-432w-68c1e9d2.webp 432w, /images/mosaic-example-og-864w-a55bc7b7.webp 864w",
};

export default function OGImageDemo() {
  const [inputUrl, setInputUrl] = useState("");
  const [demoData, setDemoData] = useState<DemoPreview | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!inputUrl) {
      setError("Please enter a URL");
      return;
    }

    setIsLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ url: inputUrl, mode: "demo" });
      const response = await fetch(`/use?${params}`);
      const data = (await response.json()) as DemoResponse;
      setDemoData("normalizedUrl" in data ? data : null);
      if (data.error) setError(data.error);
    } catch {
      setError("Couldn't load a preview. Check the URL and try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const preview: Preview = {
    title: demoData?.title ?? defaultPreview.title,
    description: demoData?.description ?? defaultPreview.description,
    url: demoData?.normalizedUrl ?? defaultPreview.url,
  };
  const originalImage = demoData?.image
    ? { src: demoData.image }
    : exampleOriginalImage;
  const mosaicImage = demoData?.imageUrl
    ? { src: demoData.imageUrl }
    : exampleMosaicImage;

  return (
    <div className="demo">
      <form onSubmit={handleSubmit}>
        <div>
          <Globe size={16} color="var(--muted-foreground)" aria-hidden="true" />
          <input
            value={inputUrl}
            onChange={(e) => {
              setInputUrl(e.target.value);
            }}
            placeholder="yourwebsite.com"
            aria-label="Enter URL for OG image preview"
          />
        </div>
        <button type="submit" className="button lg" disabled={isLoading}>
          {isLoading ? <LoadingSpinner /> : null}
          Generate preview
        </button>
      </form>
      {error ? (
        <p className="error" role="alert">
          {error}
        </p>
      ) : demoData?.notice ? (
        <p className="muted" role="status">
          {demoData.notice}
        </p>
      ) : null}
      <div className="previews">
        <PreviewCard
          label="Your current og:image"
          isLoading={isLoading}
          image={originalImage}
          alt="Original Open Graph Image"
          preview={preview}
          priority
        />
        <PreviewCard
          label="With Mosaic"
          isLoading={isLoading}
          image={mosaicImage}
          alt="Mosaic Open Graph Image"
          preview={preview}
          highlight
        />
      </div>
    </div>
  );
}
