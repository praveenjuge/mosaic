/**
 * The dashboard's traffic numbers, as `src/server/analytics.ts` answers them.
 *
 * Every `/use` request records one event, and so does each screenshot taken
 * in the background (stale refreshes, new sites, regenerations), so totals
 * count image requests plus background screenshots.
 */

export const ANALYTICS_DAYS = 7;

export type TrafficCounts = {
  /** Served an existing image, fresh or stale. */
  cached: number;
  /** Took a new screenshot. */
  generated: number;
  /** A screenshot failed or a limit stopped it; an older or example image was served. */
  fallback: number;
};

export type DashboardAnalytics =
  | { available: false }
  | {
      available: true;
      /** Oldest first, one per UTC day, ending today. */
      days: Array<{ day: string } & TrafficCounts>;
      totals: TrafficCounts;
      sites: Record<string, TrafficCounts>;
      top_pages: Array<{ page_url: string; requests: number }>;
    };

export type ReadyAnalytics = Extract<DashboardAnalytics, { available: true }>;

/**
 * Picks what the dashboard shows for its analytics, which are `null` while
 * their query is still loading.
 */
export function matchAnalytics<T>(
  analytics: DashboardAnalytics | null,
  show: {
    loading: () => T;
    unavailable: () => T;
    ready: (analytics: ReadyAnalytics) => T;
  },
): T {
  if (!analytics) return show.loading();
  return analytics.available ? show.ready(analytics) : show.unavailable();
}

export function totalRequests(counts: TrafficCounts): number {
  return counts.cached + counts.generated + counts.fallback;
}
