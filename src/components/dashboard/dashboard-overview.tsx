import { Skeleton } from "@/components/skeleton";
import { formatNumber } from "@/lib/format";
import {
  ANALYTICS_DAYS,
  matchAnalytics,
  totalRequests,
  type DashboardAnalytics,
} from "@/lib/site-analytics";
import type { DashboardWebsite } from "@/lib/types";
import type { ReactNode } from "react";

function StatCard({
  label,
  value,
  detail,
}: {
  label: string;
  value: ReactNode;
  detail?: ReactNode;
}) {
  return (
    <div className="card stat">
      <p className="muted">{label}</p>
      <div className="title number">{value}</div>
      {detail ? <p className="muted small">{detail}</p> : null}
    </div>
  );
}

const REQUESTS_LABEL = "Image requests";
const CACHE_LABEL = "Served from cache";

function TrafficStats({ analytics }: { analytics: DashboardAnalytics | null }) {
  return matchAnalytics(analytics, {
    loading: () => (
      <>
        {[REQUESTS_LABEL, CACHE_LABEL].map((label) => (
          <StatCard
            key={label}
            label={label}
            value={<Skeleton height="2rem" width="5rem" />}
            detail={`Last ${ANALYTICS_DAYS} days`}
          />
        ))}
      </>
    ),
    unavailable: () => (
      <>
        <StatCard label={REQUESTS_LABEL} value="—" detail="Unavailable" />
        <StatCard label={CACHE_LABEL} value="—" detail="Unavailable" />
      </>
    ),
    ready: ({ totals }) => {
      const requests = totalRequests(totals);
      return (
        <>
          <StatCard
            label={REQUESTS_LABEL}
            value={formatNumber(requests)}
            detail={`Last ${ANALYTICS_DAYS} days`}
          />
          <StatCard
            label={CACHE_LABEL}
            value={
              requests
                ? `${Math.round((totals.cached / requests) * 100)}%`
                : "—"
            }
            detail={`${formatNumber(totals.generated)} new screenshots`}
          />
        </>
      );
    },
  });
}

export function DashboardOverview({
  websites,
  analytics,
}: {
  websites: DashboardWebsite[];
  analytics: DashboardAnalytics | null;
}) {
  return (
    <div className="stats">
      <StatCard label="Websites" value={formatNumber(websites.length)} />
      <StatCard
        label="OG images"
        value={formatNumber(
          websites.reduce((total, website) => total + website.image_count, 0),
        )}
        detail="Cached and ready to serve"
      />
      <TrafficStats analytics={analytics} />
    </div>
  );
}
