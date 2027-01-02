/**
 * Daily screenshot budgets, counted per UTC day in `generation_budgets`: one
 * row per client, one per website and one for the whole service, for production
 * `/use` screenshots and for the home page demo.
 */

import { DAY_MS, utcDayStart } from "@/lib/time";
import type { DashboardBudget } from "@/lib/types";
import type { D1Queryable } from "@/server/db";

export type GenerationKind = "production" | "demo";

/**
 * Maximum fresh screenshots per UTC day, across the service (`global`), for
 * the `/use` requests of one website (`site`), and for one client network or
 * user (`client`). Demo covers the anonymous home page demo.
 */
export const DAILY_GENERATION_LIMITS = {
  production: { global: 500, site: 100, client: 50 },
  demo: { global: 100, client: 10 },
} as const;

type BudgetScope =
  | `${GenerationKind}-${"client" | "global"}`
  | "production-site";

const SERVICE_KEY = "service";

/**
 * A request's client: its IPv4 address or IPv6 /64 network. One connection
 * gets a whole /64, so counting single IPv6 addresses would limit nobody.
 */
export function requestClientKey(request: Request): string {
  const ip = request.headers.get("CF-Connecting-IP") ?? "unknown";
  if (!ip.includes(":")) return ip;
  const [start, end] = ip
    .split("::")
    .map((part) => part.split(":").filter(Boolean));
  const zeros = Math.max(0, 8 - start.length - (end?.length ?? 0));
  const groups = [...start, ...Array(zeros).fill("0"), ...(end ?? [])];
  const network = groups
    .slice(0, 4)
    .map((group) => Number.parseInt(group, 16).toString(16));
  return `${network.join(":")}::/64`;
}

/**
 * The `RateLimit-*` fields (RFC 9443) that advertise a client's daily
 * screenshot budget, so an agent can back off before it runs into the
 * fallback image. The per-minute request limit lives in `wrangler.jsonc`,
 * which this code cannot read; a 429 carries `Retry-After` for it instead.
 */
export function dailyBudgetHeaders(
  kind: GenerationKind,
): Record<string, string> {
  const limit = DAILY_GENERATION_LIMITS[kind].client;
  // RFC 9443 fields: the quota and window are parameters of the policy, not
  // part of its quoted name.
  return { "RateLimit-Policy": `"daily";q=${limit};w=${DAY_MS / 1000}` };
}

/** Seconds until the daily budgets reset, as `RateLimit-Reset` counts down. */
export function secondsUntilDailyReset(now = Date.now()): number {
  return Math.max(1, Math.ceil((utcDayStart(now) + DAY_MS - now) / 1000));
}

/** Headers for a request a limit refused or answered with the fallback image. */
export function limitReachedHeaders(
  kind: GenerationKind,
  retryAfterSeconds: number,
): Record<string, string> {
  return {
    ...dailyBudgetHeaders(kind),
    "RateLimit-Remaining": "0",
    "RateLimit-Reset": String(retryAfterSeconds),
    "Retry-After": String(retryAfterSeconds),
  };
}

const USER_KEY_PREFIX = "user:";

/** The client for screenshots a signed-in user starts from the dashboard. */
export function userClientKey(userId: string): string {
  return `${USER_KEY_PREFIX}${userId}`;
}

/**
 * Reserve one screenshot of a page on `hostname` against every daily budget
 * it counts toward. One statement checks and counts them all, so a request
 * that any budget refuses spends none of the others.
 *
 * Screenshots users start from the dashboard skip the website's budget, so
 * strangers' `/use` requests can't stop an owner from regenerating a page.
 */
export async function reserveGeneration(
  db: D1Queryable,
  kind: GenerationKind,
  clientKey: string,
  hostname: string,
): Promise<boolean> {
  const limits = DAILY_GENERATION_LIMITS[kind];
  const budgets: [scope: BudgetScope, key: string, limit: number][] = [
    [`${kind}-client`, clientKey, limits.client],
    [`${kind}-global`, SERVICE_KEY, limits.global],
  ];
  if ("site" in limits && !clientKey.startsWith(USER_KEY_PREFIX)) {
    budgets.push(["production-site", hostname, limits.site]);
  }

  const today = utcDayStart();
  const { results } = await db
    .prepare(
      `WITH budgets(scope, budget_key, window_start, max_count) AS (
         VALUES ${budgets.map(() => "(?, ?, ?, ?)").join(", ")}
       )
       INSERT INTO generation_budgets (scope, budget_key, window_start, count)
       SELECT scope, budget_key, window_start, 1 FROM budgets
       WHERE NOT EXISTS (
         SELECT 1 FROM budgets
         JOIN generation_budgets AS used
           USING (scope, budget_key, window_start)
         WHERE used.count >= budgets.max_count
       )
       ON CONFLICT(scope, budget_key) DO UPDATE SET
         window_start = excluded.window_start,
         count = CASE
           WHEN generation_budgets.window_start = excluded.window_start
             THEN generation_budgets.count + 1
           ELSE 1
         END
       RETURNING count`,
    )
    .bind(
      ...budgets.flatMap(([scope, key, limit]) => [scope, key, today, limit]),
    )
    .all();
  return results.length > 0;
}

/**
 * Today's production screenshots across the service and those the user
 * started (adding sites, regenerating pages), as a statement for the
 * dashboard's batch. Older windows count as zero.
 */
export function dashboardBudgetStatement(db: D1Queryable, userId: string) {
  return db
    .prepare(
      `SELECT scope, count FROM generation_budgets
       WHERE window_start = ?
         AND ((scope = ? AND budget_key = ?) OR (scope = ? AND budget_key = ?))`,
    )
    .bind(
      utcDayStart(),
      "production-global" satisfies BudgetScope,
      SERVICE_KEY,
      "production-client" satisfies BudgetScope,
      userClientKey(userId),
    );
}

/** The dashboard's budget from `dashboardBudgetStatement`'s rows. */
export function dashboardBudget(
  rows: { scope: string; count: number }[],
): DashboardBudget {
  const used = (scope: BudgetScope) =>
    rows.find((row) => row.scope === scope)?.count ?? 0;
  const limits = DAILY_GENERATION_LIMITS.production;
  return {
    service: { used: used("production-global"), limit: limits.global },
    user: { used: used("production-client"), limit: limits.client },
    resets_at: utcDayStart() + DAY_MS,
  };
}
