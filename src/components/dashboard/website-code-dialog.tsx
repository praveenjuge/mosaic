import { GuideLink } from "@/components/help/guides";
import { Dialog } from "@/components/ui/dialog";
import { guideLinks, contentLinks } from "@/lib/content";
import { buildMetaTags, pageUrlFor, splitPageUrl } from "@/lib/meta-tags";
import { imageEndpointUrl } from "@/lib/url";
import { Link } from "@tanstack/react-router";
import { useEffect, useId, useRef, useState } from "react";
import { Check, Copy, TriangleExclamationPoint } from "vadivam-react";

type CopyState = "idle" | "copied" | "failed";

function CopyTextButton({ text, label }: { text: string; label: string }) {
  const [state, setState] = useState<CopyState>("idle");
  const resetTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(resetTimer.current), []);

  const show = (next: CopyState) => {
    setState(next);
    clearTimeout(resetTimer.current);
    resetTimer.current = setTimeout(
      () => {
        setState("idle");
      },
      next === "failed" ? 4000 : 2000,
    );
  };

  const copy = () => {
    // The browser can refuse clipboard access; the text stays selectable.
    navigator.clipboard.writeText(text).then(
      () => {
        show("copied");
      },
      () => {
        show("failed");
      },
    );
  };

  return (
    <button type="button" className="button outline sm" onClick={copy}>
      {state === "copied" ? (
        <Check color="var(--brand)" />
      ) : state === "failed" ? (
        <TriangleExclamationPoint color="var(--destructive)" />
      ) : (
        <Copy />
      )}
      <span aria-live="polite">
        {state === "copied"
          ? "Copied"
          : state === "failed"
            ? "Couldn't copy. Select the text instead."
            : label}
      </span>
    </button>
  );
}

/**
 * Ready-to-paste meta tags for any page of a website, starting at `pageUrl`
 * (an `http:` page keeps its protocol, since it has its own image) or the
 * home page. Opened through `GetCodeButton`.
 */
export function WebsiteCodeDialog({
  hostname,
  pageUrl: initialPageUrl,
  onClose,
}: {
  hostname: string;
  pageUrl?: string;
  onClose: () => void;
}) {
  const pathId = useId();
  const initial = initialPageUrl
    ? splitPageUrl(initialPageUrl)
    : { path: "", protocol: "https:" as const };
  const [path, setPath] = useState(initial.path);
  const pageUrl = pageUrlFor(hostname, path, initial.protocol);
  // A pasted full URL can switch the protocol.
  const { protocol } = splitPageUrl(pageUrl);
  const tags = buildMetaTags(pageUrl);
  const imageUrl = imageEndpointUrl(pageUrl);

  return (
    <Dialog
      className="code-dialog"
      title={`Add Mosaic to ${hostname}`}
      description={
        <>
          Paste these tags in the page&apos;s <code>&lt;head&gt;</code>. Each
          page gets its own screenshot.
        </>
      }
      onClose={onClose}
    >
      <div className="field">
        <label htmlFor={pathId}>Page</label>
        <div className="input input-group">
          <span className="truncate">
            {protocol === "http:" ? "http://" : ""}
            {hostname}/
          </span>
          <input
            id={pathId}
            value={path.replace(/^\/+/, "")}
            onChange={(event) => {
              setPath(event.target.value);
            }}
            placeholder="blog/my-post"
          />
        </div>
      </div>
      <div className="code">
        <div>
          <span className="muted small">HTML</span>
          <CopyTextButton text={tags} label="Copy tags" />
        </div>
        <pre>
          <code>{tags}</code>
        </pre>
      </div>
      <div className="links">
        <CopyTextButton text={imageUrl} label="Copy image link" />
        <a
          href={imageUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="button ghost sm"
        >
          Preview image
        </a>
      </div>
      <div className="frameworks">
        <p className="muted small">
          Using a framework? Follow its guide, then{" "}
          <Link {...contentLinks.testPreviews} className="link">
            test your previews
          </Link>
          .
        </p>
        <div className="guide-links">
          {guideLinks.map((guide) => (
            <GuideLink
              key={guide.slug}
              guide={guide}
              className="button outline sm"
            />
          ))}
        </div>
      </div>
    </Dialog>
  );
}
