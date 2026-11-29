import { LoadingSpinner } from "@/components/spinner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import type { DemoPreview, DemoResponse } from "@/lib/types";
import { cn } from "@/lib/utils";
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
    <figure className="flex w-full min-w-0 flex-col gap-2.5">
      <figcaption className="text-muted-foreground flex items-center gap-2 px-1 text-xs font-medium">
        <span
          aria-hidden="true"
          className={cn(
            "size-1.5 rounded-full",
            highlight ? "bg-brand" : "bg-muted-foreground/40",
          )}
        />
        {label}
      </figcaption>
      <div className="bg-card overflow-hidden rounded-xl border shadow-xs">
        <div className="relative aspect-[1.91/1] w-full border-b">
          {isLoading ? (
            <Skeleton className="size-full rounded-none!" />
          ) : (
            <>
              <Skeleton className="absolute inset-0 size-full rounded-none!" />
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
                className="relative size-full object-cover object-top"
              />
            </>
          )}
        </div>
        <div className="flex flex-col gap-1 p-4 text-xs">
          {isLoading ? (
            <>
              <Skeleton className="h-3 w-1/3" />
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-8 w-full" />
            </>
          ) : (
            <>
              <p className="text-muted-foreground truncate">{preview.url}</p>
              <p className="line-clamp-1 text-sm font-medium">
                {preview.title}
              </p>
              <p className="text-muted-foreground line-clamp-2">
                {preview.description}
              </p>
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
    <div className="bg-surface mx-auto w-full max-w-5xl rounded-3xl border p-3 shadow-sm md:p-5">
      <form
        onSubmit={handleSubmit}
        className="bg-background flex flex-col gap-2 rounded-2xl border p-2 shadow-xs sm:flex-row"
      >
        <div className="flex flex-1 items-center gap-2 pl-2">
          <Globe
            className="text-muted-foreground size-4 shrink-0"
            aria-hidden="true"
          />
          <Input
            value={inputUrl}
            onChange={(e) => {
              setInputUrl(e.target.value);
            }}
            placeholder="yourwebsite.com"
            aria-label="Enter URL for OG image preview"
            bare
            className="h-9 rounded-lg px-1"
          />
        </div>
        <Button type="submit" disabled={isLoading} size="lg" className="h-9!">
          {isLoading ? <LoadingSpinner /> : null}
          Generate preview
        </Button>
      </form>
      {error ? (
        <p className="text-destructive mt-4 text-center text-sm" role="alert">
          {error}
        </p>
      ) : demoData?.notice ? (
        <p
          className="text-muted-foreground mt-4 text-center text-sm"
          role="status"
        >
          {demoData.notice}
        </p>
      ) : null}
      <div className="mt-5 grid gap-5 md:grid-cols-2 md:gap-6">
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
