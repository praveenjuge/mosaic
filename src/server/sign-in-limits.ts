/**
 * Limits on sign-in codes, counted in `sign_in_code_limits`. Better Auth only
 * limits requests per IP address, so without these, requests from many
 * addresses could flood one inbox with codes or use up the account's daily
 * email quota.
 */

import { DAY_MS } from "@/lib/time";
import type { D1Queryable } from "@/server/db";

const HOUR_MS = 60 * 60 * 1000;

/**
 * `requester` is one client network asking for one inbox. Its share is a
 * quarter of the inbox's, so a stranger on one network can't keep an
 * account's owner from getting a code. `inbox-sent-day` counts the emails an
 * inbox was sent; the other inbox limits count requests.
 */
export const SIGN_IN_CODE_LIMITS = {
  "requester-hour": { windowMs: HOUR_MS, max: 3 },
  "requester-day": { windowMs: DAY_MS, max: 5 },
  "inbox-hour": { windowMs: HOUR_MS, max: 12 },
  "inbox-day": { windowMs: DAY_MS, max: 20 },
  "inbox-sent-day": { windowMs: DAY_MS, max: 20 },
  "service-day": { windowMs: DAY_MS, max: 200 },
} as const;

/**
 * How many of the day's emails are kept for inboxes that ask for their first
 * code of the day, so repeat requests for a few known accounts can't stop
 * sign-in for everyone.
 */
export const RESERVED_FOR_FIRST_CODES = 50;

type LimitScope = keyof typeof SIGN_IN_CODE_LIMITS;

const SERVICE_KEY = "service";

const windowStartOf = (scope: LimitScope) => {
  const { windowMs } = SIGN_IN_CODE_LIMITS[scope];
  return Math.floor(Date.now() / windowMs) * windowMs;
};

/**
 * Counts one use in every scope, but only when all of them have room, so a
 * refused request uses up nothing. Returns rows only if it was counted.
 */
function countUse(
  db: D1Queryable,
  uses: { scope: LimitScope; key: string; max?: number }[],
) {
  return db
    .prepare(
      `WITH uses(scope, limit_key, window_start, max_count) AS (
         VALUES ${uses.map(() => "(?, ?, ?, ?)").join(", ")}
       )
       INSERT INTO sign_in_code_limits (scope, limit_key, window_start, count)
       SELECT scope, limit_key, window_start, 1 FROM uses
       WHERE NOT EXISTS (
         SELECT 1 FROM uses
         JOIN sign_in_code_limits AS used USING (scope, limit_key, window_start)
         WHERE used.count >= uses.max_count
       )
       ON CONFLICT(scope, limit_key) DO UPDATE SET
         window_start = excluded.window_start,
         count = CASE
           WHEN sign_in_code_limits.window_start = excluded.window_start
             THEN sign_in_code_limits.count + 1
           ELSE 1
         END
       RETURNING count`,
    )
    .bind(
      ...uses.flatMap(
        ({ scope, key, max = SIGN_IN_CODE_LIMITS[scope].max }) => [
          scope,
          key,
          windowStartOf(scope),
          max,
        ],
      ),
    );
}

async function hashKey(value: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

const inboxKey = (email: string) => hashKey(email.trim().toLowerCase());

/**
 * Whether `client` (`requestClientKey()`) may ask for another code for
 * `email`. Called for every address, with or without an account, so the
 * answer says nothing about which exist.
 */
export async function reserveInboxCode(
  db: D1Queryable,
  email: string,
  client: string,
): Promise<boolean> {
  const inbox = await inboxKey(email);
  const requester = await hashKey(`${inbox} ${client}`);
  const [, counted] = await db.batch([
    // Counts from windows that have ended no longer matter.
    db
      .prepare("DELETE FROM sign_in_code_limits WHERE window_start <= ?")
      .bind(Date.now() - DAY_MS),
    countUse(db, [
      { scope: "requester-hour", key: requester },
      { scope: "requester-day", key: requester },
      { scope: "inbox-hour", key: inbox },
      { scope: "inbox-day", key: inbox },
    ]),
  ]);
  return counted.results.length > 0;
}

/** The service's email limit for this inbox now, and whether it has room. */
async function serviceRoom(db: D1Queryable, inbox: string) {
  const { results } = await db
    .prepare(
      `SELECT scope, count FROM sign_in_code_limits
       WHERE window_start = ?
         AND ((scope = ? AND limit_key = ?) OR (scope = ? AND limit_key = ?))`,
    )
    .bind(
      windowStartOf("service-day"),
      "service-day" satisfies LimitScope,
      SERVICE_KEY,
      "inbox-sent-day" satisfies LimitScope,
      inbox,
    )
    .all<{ scope: LimitScope; count: number }>();
  const countOf = (scope: LimitScope) =>
    results.find((row) => row.scope === scope)?.count ?? 0;
  const limit = SIGN_IN_CODE_LIMITS["service-day"].max;
  const max =
    countOf("inbox-sent-day") > 0 ? limit - RESERVED_FOR_FIRST_CODES : limit;
  return { max, hasRoom: countOf("service-day") < max };
}

/**
 * Whether the service could email `email` a code now. Checked before a code
 * is made, because a new code cancels the one the person may already have.
 */
export async function canSendCode(
  db: D1Queryable,
  email: string,
): Promise<boolean> {
  return (await serviceRoom(db, await inboxKey(email))).hasRoom;
}

/** Whether the service may send this email. Counts only real sends. */
export async function reserveServiceSend(
  db: D1Queryable,
  email: string,
): Promise<boolean> {
  const inbox = await inboxKey(email);
  const { max } = await serviceRoom(db, inbox);
  const { results } = await countUse(db, [
    { scope: "service-day", key: SERVICE_KEY, max },
    { scope: "inbox-sent-day", key: inbox },
  ]).all();
  return results.length > 0;
}
