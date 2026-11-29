import AddWebsite from "@/components/dashboard/add-website";
import { GetCodeButton } from "@/components/dashboard/get-code-button";
import { WebsiteActions } from "@/components/dashboard/website-actions";
import { RelativeTime } from "@/components/relative-time";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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
    loading: () => <Skeleton className="h-4 w-10" />,
    unavailable: () => <span className="text-muted-foreground">—</span>,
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
    <TableRow>
      <TableCell className="pl-5">
        <div className="flex items-center gap-3">
          <span className="bg-muted grid size-7 shrink-0 place-items-center rounded-md border">
            <img
              src={faviconUrl}
              alt=""
              className="size-3.5"
              width={14}
              height={14}
            />
          </span>
          <a
            href={fullUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="max-w-40 truncate font-medium hover:underline sm:max-w-xs"
          >
            {website.url_base}
          </a>
        </div>
      </TableCell>
      <TableCell className="hidden tabular-nums sm:table-cell">
        {formatNumber(website.image_count)}
      </TableCell>
      <TableCell className="hidden tabular-nums md:table-cell">
        <Requests analytics={analytics} hostname={website.url_base} />
      </TableCell>
      <TableCell className="text-muted-foreground hidden lg:table-cell">
        {website.last_generated_at ? (
          <RelativeTime timestamp={website.last_generated_at} />
        ) : (
          "Never"
        )}
      </TableCell>
      <TableCell className="pr-3">
        <div className="flex items-center justify-end gap-1">
          <GetCodeButton
            hostname={website.url_base}
            variant="outline"
            size="sm"
            aria-label="Get code"
          >
            <Code />
            <span className="hidden sm:inline">Get code</span>
          </GetCodeButton>
          <WebsiteActions
            websiteId={website.id}
            currentUrl={website.url_base}
            imageCount={website.image_count}
          />
        </div>
      </TableCell>
    </TableRow>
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
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent!">
            <TableHead className="pl-5">Website</TableHead>
            <TableHead className="hidden sm:table-cell">OG images</TableHead>
            <TableHead className="hidden md:table-cell">
              Requests ({ANALYTICS_DAYS}d)
            </TableHead>
            <TableHead className="hidden lg:table-cell">
              Last generated
            </TableHead>
            <TableHead className="pr-5 text-right!">
              <span className="sr-only">Actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {websites.map((website) => (
            <WebsiteRow
              key={website.id}
              website={website}
              analytics={analytics}
            />
          ))}
        </TableBody>
      </Table>
    </DashboardPanel>
  );
}
