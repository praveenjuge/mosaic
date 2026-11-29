/**
 * The `/use` outcomes dataset in Workers Analytics Engine
 * (`mosaic_og_generations`): one event per production `/use` outcome,
 * written through `OG_ANALYTICS` and read back for the dashboard through the
 * `ANALYTICS_SQL` binding. Columns: index1 = hostname (cut to 96 bytes),
 * blob1 = outcome, blob2 = hostname, blob3 = page URL without its query
 * string, double1 = durationMs, double2 = bytes.
 *
 * Local Analytics Engine accepts writes but has no SQL API, so the dashboard
 * shows traffic as unavailable in dev.
 *
 * @see https://developers.cloudflare.com/analytics/analytics-engine/
 */

import {
  ANALYTICS_DAYS,
  type DashboardAnalytics,
  type TrafficCounts,
} from "@/lib/site-analytics";
import { DAY_MS, utcDayStart } from "@/lib/time";
import { stripTrailingSlashes } from "@/lib/url";
import { env } from "cloudflare:workers";

type GenerationOutcome =
  | "cache_hit"
  | "stale_hit"
  | "generated"
  | "failed"
  | "rate_limited"
  | "budget_exhausted"
  | "locked"
  | "unregistered";

/** Analytics Engine keeps the first 96 bytes of an index. */
const INDEX_LENGTH = 96;
/**
 * Most hostnames one dashboard counts, which keeps each query well under the
 * SQL API's 10 KiB statement. Sites past it show no traffic.
 */
const MAX_HOSTNAMES = 100;
const TOP_PAGES_LIMIT = 8;

interface GenerationEvent {
  outcome: GenerationOutcome;
  hostname: string;
  /** The canonical page URL the request asked for; stored without its query. */
  pageUrl: string;
  /** Screenshot plus upload time, for `generated` and `failed`. */
  durationMs?: number;
  /** Stored image size, for `generated`. */
  bytes?: number;
}

/**
 * Record one production `/use` outcome. `writeDataPoint` doesn't block;
 * failures are logged and never affect the response.
 */
export function recordGenerationEvent({
  outcome,
  hostname,
  pageUrl,
  durationMs = 0,
  bytes = 0,
}: GenerationEvent) {
  // Query strings can hold tokens or personal data, and anyone who saves a
  // hostname sees its top pages. Trailing slashes go too, so the result
  // matches `canonicalPage()`.
  const page = stripTrailingSlashes(pageUrl.split(/[?#]/, 1)[0]);
  try {
    env.OG_ANALYTICS.writeDataPoint({
      indexes: [hostname.slice(0, INDEX_LENGTH)],
      // A data point's blobs share a size limit; an oversized one would
      // drop the whole event.
      blobs: [outcome, hostname, page.slice(0, 2048)],
      doubles: [durationMs, bytes],
    });
  } catch (error) {
    console.error("[ANALYTICS] Failed to record generation event:", error);
  }
}

/** One `(day, outcome, hostname)` group from the dataset. */
type AnalyticsRow = {
  day: string;
  outcome: string;
  hostname: string;
  requests: number;
};

type TopPageRow = { page_url: string; requests: number };

/**
 * The SQL the dashboard runs. Hostnames are positional parameters, never SQL
 * text. `index1` holds a hostname cut to 96 bytes, which a longer look-alike
 * can share, so the full hostname in `blob2` must match too. Analytics Engine
 * applies sample weights to `COUNT` itself. The window starts at midnight UTC
 * on the chart's first day, so totals cover exactly the days the chart shows.
 */
function analyticsQueries(
  table: string,
  hostnames: string[],
  now: number,
): { breakdown: AnalyticsSQLQuery; topPages: AnalyticsSQLQuery } {
  const since = utcDayStart(now) - (ANALYTICS_DAYS - 1) * DAY_MS;
  // `$1` is the window start; hostnames follow.
  const placeholders = (offset: number) =>
    hostnames.map((_, index) => `$${offset + index + 2}`).join(", ");
  const where = `timestamp >= $1
    AND index1 IN (${placeholders(0)})
    AND blob2 IN (${placeholders(hostnames.length)})`;
  const params = [
    new Date(since).toISOString(),
    ...hostnames.map((hostname) => hostname.slice(0, INDEX_LENGTH)),
    ...hostnames,
  ];

  return {
    breakdown: {
      query: `SELECT toStartOfDay(timestamp) AS day, blob1 AS outcome,
        blob2 AS hostname, COUNT(*) AS requests
      FROM events.analyticsEngine.${table}
      WHERE ${where}
      GROUP BY day, outcome, hostname`,
      params,
    },
    topPages: {
      query: `SELECT blob3 AS page_url, COUNT(*) AS requests
      FROM events.analyticsEngine.${table}
      WHERE ${where} AND blob3 != '' AND blob1 != 'unregistered'
      GROUP BY page_url
      ORDER BY requests DESC
      LIMIT ${TOP_PAGES_LIMIT}`,
      params,
    },
  };
}

const OUTCOME_GROUPS: Partial<Record<GenerationOutcome, keyof TrafficCounts>> =
  {
    cache_hit: "cached",
    stale_hit: "cached",
    generated: "generated",
    failed: "fallback",
    rate_limited: "fallback",
    budget_exhausted: "fallback",
    // `locked` waits on another request's screenshot, which records its own
    // event; `unregistered` happened before the site was saved.
  };

const emptyCounts = (): TrafficCounts => ({
  cached: 0,
  generated: 0,
  fallback: 0,
});

function utcDay(timestamp: number): string {
  return new Date(timestamp).toISOString().slice(0, 10);
}

function summarizeAnalytics(
  rows: AnalyticsRow[],
  topPages: TopPageRow[],
  now: number,
): DashboardAnalytics {
  const days = new Map<string, TrafficCounts>();
  for (let offset = ANALYTICS_DAYS - 1; offset >= 0; offset--) {
    days.set(utcDay(now - offset * DAY_MS), emptyCounts());
  }
  const totals = emptyCounts();
  // A Map, so a hostname can never collide with an object property.
  const sites = new Map<string, TrafficCounts>();

  for (const row of rows) {
    const group = OUTCOME_GROUPS[row.outcome as GenerationOutcome];
    if (!group) continue;
    const requests = Number(row.requests) || 0;
    // `toStartOfDay` answers "YYYY-MM-DD 00:00:00" (or ISO).
    const day = days.get(String(row.day).slice(0, 10));
    if (day) day[group] += requests;
    totals[group] += requests;
    const site = sites.get(row.hostname) ?? emptyCounts();
    site[group] += requests;
    sites.set(row.hostname, site);
  }

  return {
    available: true,
    days: [...days].map(([day, counts]) => ({ day, ...counts })),
    totals,
    sites: Object.fromEntries(sites),
    top_pages: topPages.map(({ page_url, requests }) => ({
      page_url,
      requests: Number(requests) || 0,
    })),
  };
}

/**
 * Traffic for the given hostnames over the chart's days, or
 * `{ available: false }` in dev and when the SQL API fails.
 */
export async function querySiteAnalytics(
  hostnames: string[],
): Promise<DashboardAnalytics> {
  // Local Analytics Engine has no SQL API.
  if (import.meta.env.DEV) return { available: false };
  const now = Date.now();

  const dataset = env.OG_ANALYTICS_DATASET;
  if (!/^[A-Za-z0-9_]+$/.test(dataset)) {
    console.error("[ANALYTICS] OG_ANALYTICS_DATASET is not a dataset name");
    return { available: false };
  }
  const unique = [...new Set(hostnames.filter(Boolean))].slice(
    0,
    MAX_HOSTNAMES,
  );
  if (unique.length === 0) return summarizeAnalytics([], [], now);

  const queries = analyticsQueries(`"${dataset}"`, unique, now);
  try {
    const [breakdown, topPages] = await Promise.all([
      env.ANALYTICS_SQL.query<AnalyticsRow>(queries.breakdown),
      env.ANALYTICS_SQL.query<TopPageRow>(queries.topPages),
    ]);
    return summarizeAnalytics(breakdown.data, topPages.data, now);
  } catch (error) {
    console.error("[ANALYTICS] Failed to query site analytics:", error);
    return { available: false };
  }
}
