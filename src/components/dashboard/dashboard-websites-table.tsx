import AddWebsite from "@/components/dashboard/add-website";
import { GetCodeButton } from "@/components/dashboard/get-code-button";
import { WebsiteActions } from "@/components/dashboard/website-actions";
import { RelativeTime } from "@/components/relative-time";
import { Skeleton } from "@/components/skeleton";
import { formatNumber } from "@/lib/format";
import {
  ANALYTICS_DAYS,
  matchAnalytics,
  totalRequests,
  type DashboardAnalytics,
} from "@/lib/site-analytics";
import type { DashboardWebsite } from "@/lib/types";
import { Code } from "vadivam-react";
import { DashboardPanel } from "./dashboard-panel";

function Requests({
  analytics,
  hostname,
}: {
  analytics: DashboardAnalytics | null;
  hostname: string;
}) {
  return matchAnalytics(analytics, {
    loading: () => <Skeleton height="1rem" width="2.5rem" />,
    unavailable: () => <span className="muted">—</span>,
    // `hasOwn`, so a hostname can never match an inherited property.
    ready: ({ sites }) => (
      <>
        {formatNumber(
          Object.hasOwn(sites, hostname) ? totalRequests(sites[hostname]) : 0,
        )}
      </>
    ),
  });
}

function WebsiteRow({
  website,
  analytics,
}: {
  website: DashboardWebsite;
  analytics: DashboardAnalytics | null;
}) {
  const fullUrl = `https://${website.url_base}`;
  const faviconUrl = `https://www.google.com/s2/favicons?domain=${fullUrl}&sz=64`;

  return (
    <tr>
      <td>
        <div className="site">
          <span>
            <img src={faviconUrl} alt="" width={14} height={14} />
          </span>
          <a
            href={fullUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="truncate"
          >
            {website.url_base}
          </a>
        </div>
      </td>
      <td className="number">{formatNumber(website.image_count)}</td>
      <td className="number">
        <Requests analytics={analytics} hostname={website.url_base} />
      </td>
      <td className="muted">
        {website.last_generated_at ? (
          <RelativeTime timestamp={website.last_generated_at} />
        ) : (
          "Never"
        )}
      </td>
      <td>
        <div className="actions">
          <GetCodeButton
            hostname={website.url_base}
            className="button outline sm"
            aria-label="Get code"
          >
            <Code />
            <span className="wide-only">Get code</span>
          </GetCodeButton>
          <WebsiteActions
            websiteId={website.id}
            currentUrl={website.url_base}
            imageCount={website.image_count}
          />
        </div>
      </td>
    </tr>
  );
}

export function DashboardWebsitesTable({
  websites,
  analytics,
}: {
  websites: DashboardWebsite[];
  analytics: DashboardAnalytics | null;
}) {
  return (
    <DashboardPanel
      title="Websites"
      description="Pages on these hostnames get OG images from Mosaic."
      action={<AddWebsite />}
    >
      <div className="websites">
        <table>
          <thead>
            <tr>
              <th>Website</th>
              <th>OG images</th>
              <th>Requests ({ANALYTICS_DAYS}d)</th>
              <th>Last generated</th>
              <th>
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {websites.map((website) => (
              <WebsiteRow
                key={website.id}
                website={website}
                analytics={analytics}
              />
            ))}
          </tbody>
        </table>
      </div>
    </DashboardPanel>
  );
}
