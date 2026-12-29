import WelcomeEmptyState from "@/components/dashboard/welcome-empty-state";
import { Toaster } from "@/components/ui/toaster";
import type { DashboardAnalytics } from "@/lib/site-analytics";
import type { DashboardStats } from "@/lib/types";
import { Await } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { DashboardLatestImages } from "./dashboard-latest-images";
import { DashboardOverview } from "./dashboard-overview";
import { DashboardTopPages, DashboardTraffic } from "./dashboard-traffic";
import { DashboardUsage } from "./dashboard-usage";
import { DashboardWebsitesTable } from "./dashboard-websites-table";

function Dashboard({
  dashboardStats,
  analytics,
}: {
  dashboardStats: DashboardStats;
  /** `null` while the analytics query streams in. */
  analytics: DashboardAnalytics | null;
}) {
  return (
    <div className="dashboard">
      <header>
        <h1 className="title">Dashboard</h1>
        <p className="muted">
          Your websites and the link previews Mosaic serves for them.
        </p>
      </header>
      <DashboardOverview
        websites={dashboardStats.websites}
        analytics={analytics}
      />
      <div className="columns">
        <DashboardTraffic analytics={analytics} />
        <DashboardUsage budget={dashboardStats.budget} />
      </div>
      <DashboardWebsitesTable
        websites={dashboardStats.websites}
        analytics={analytics}
      />
      <div className="columns">
        <DashboardLatestImages
          latestScreenshots={dashboardStats.latest_screenshots}
        />
        <DashboardTopPages analytics={analytics} />
      </div>
    </div>
  );
}

/** The saved hostnames, which decide what the analytics cover. */
function websitesKey(stats: DashboardStats): string {
  return stats.websites
    .map(({ url_base }) => url_base)
    .sort()
    .join(" ");
}

type RetainedAnalytics = { key: string; analytics: DashboardAnalytics };

function ReportAnalytics({
  analytics,
  websites,
  onResolve,
}: {
  analytics: DashboardAnalytics;
  websites: string;
  onResolve: (retained: RetainedAnalytics) => void;
}) {
  useEffect(() => {
    onResolve({ key: websites, analytics });
  }, [analytics, websites, onResolve]);
  return null;
}

export default function DashboardPage({
  dashboardStats,
  dashboardAnalytics,
}: {
  dashboardStats: DashboardStats;
  dashboardAnalytics: Promise<DashboardAnalytics>;
}) {
  // The dashboard renders once, outside the analytics' Suspense boundary:
  // an action reloads the route and its analytics, and rendering it as the
  // boundary's fallback and content would remount it, closing open dialogs.
  // Until new numbers arrive, it keeps showing the last ones, but only while
  // they cover the same websites.
  const [retained, setRetained] = useState<RetainedAnalytics | null>(null);
  const websites = websitesKey(dashboardStats);
  const analytics = retained?.key === websites ? retained.analytics : null;

  // The Toaster stays mounted when the first website replaces the welcome.
  return (
    <>
      <Toaster />
      {dashboardStats.websites.length ? (
        <>
          <Dashboard dashboardStats={dashboardStats} analytics={analytics} />
          <Await promise={dashboardAnalytics} fallback={null}>
            {(resolved) => (
              <ReportAnalytics
                analytics={resolved}
                websites={websites}
                onResolve={setRetained}
              />
            )}
          </Await>
        </>
      ) : (
        <WelcomeEmptyState />
      )}
    </>
  );
}
