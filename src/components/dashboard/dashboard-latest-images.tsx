import { GetCodeButton } from "@/components/dashboard/get-code-button";
import { useWebsiteActions } from "@/components/dashboard/use-website-actions";
import { RelativeTime } from "@/components/relative-time";
import { formatBytes } from "@/lib/format";
import type { DashboardImageSummary, DashboardStats } from "@/lib/types";
import { cleanDisplayUrl, publicImageUrl } from "@/lib/url";
import { useTransition } from "react";
import { Code, ImageOff, RefreshCcw } from "vadivam-react";
import { DashboardPanel } from "./dashboard-panel";

function ImageCard({ item }: { item: DashboardImageSummary }) {
  const [isRegenerating, startRegenerating] = useTransition();
  const { regeneratePage } = useWebsiteActions();
  const screenshotUrl = publicImageUrl(item.key);

  return (
    <li>
      <a
        target="_blank"
        rel="noopener noreferrer"
        href={screenshotUrl}
        className="image"
      >
        <img
          src={screenshotUrl}
          alt={`OG image for ${item.page_url}`}
          width={390}
          height={204}
          loading="lazy"
        />
      </a>
      <div className="details">
        <div>
          <a
            href={item.page_url}
            target="_blank"
            rel="noopener noreferrer"
            className="truncate"
          >
            {cleanDisplayUrl(item.page_url)}
          </a>
          <p className="muted small">
            <RelativeTime timestamp={item.generated_at} /> ·{" "}
            {formatBytes(item.size_in_bytes)}
          </p>
        </div>
        <div>
          <GetCodeButton
            hostname={item.url_base}
            pageUrl={item.page_url}
            className="button ghost icon-only"
            aria-label={`Get code for ${cleanDisplayUrl(item.page_url)}`}
            title="Get code"
          >
            <Code />
          </GetCodeButton>
          <button
            type="button"
            className="button ghost icon-only"
            disabled={isRegenerating}
            onClick={() => {
              startRegenerating(async () => {
                await regeneratePage(item.page_url);
              });
            }}
            aria-label={`Regenerate ${cleanDisplayUrl(item.page_url)}`}
            title="Regenerate"
          >
            <RefreshCcw className={isRegenerating ? "spin" : undefined} />
          </button>
        </div>
      </div>
    </li>
  );
}

export function DashboardLatestImages({
  latestScreenshots,
}: {
  latestScreenshots: DashboardStats["latest_screenshots"];
}) {
  return (
    <DashboardPanel
      title="Latest OG images"
      description="Regenerate a page after you change it."
    >
      {latestScreenshots.length === 0 ? (
        <div className="panel-empty no-images">
          <ImageOff size={20} aria-hidden="true" />
          <h3>No OG images yet</h3>
          <p>Images appear here once a page on your website is requested.</p>
        </div>
      ) : (
        <ul className="images">
          {latestScreenshots.map((item) => (
            <ImageCard key={item.key} item={item} />
          ))}
        </ul>
      )}
    </DashboardPanel>
  );
}
