import DashboardPage from "@/components/dashboard/dashboard-page";
import { pageTitle } from "@/lib/seo";
import type { DashboardAnalytics } from "@/lib/site-analytics";
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_app/dashboard")({
  // A loader, unlike `beforeLoad`, is cached: coming back to the dashboard
  // shows the last stats at once and refreshes them in the background.
  loader: async ({ context }) => {
    // Imported here so the main bundle, which every page loads, doesn't
    // carry the server function runtime.
    const { getDashboardAnalytics, getDashboardStats } =
      await import("@/server/stats");
    // Not awaited: traffic streams in after the page, so a slow Analytics
    // Engine query never holds up the dashboard.
    const dashboardAnalytics = getDashboardAnalytics().catch(
      (): DashboardAnalytics => ({ available: false }),
    );
    return {
      userId: context.auth.userId,
      dashboardStats: await getDashboardStats(),
      dashboardAnalytics,
    };
  },
  head: () => ({
    meta: [
      { title: pageTitle("Dashboard") },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  const { userId, dashboardStats, dashboardAnalytics } = Route.useLoaderData();
  return (
    <DashboardPage
      // A new account gets a fresh dashboard, never the last one's
      // analytics while its own load.
      key={userId}
      dashboardStats={dashboardStats}
      dashboardAnalytics={dashboardAnalytics}
    />
  );
}
