/**
 * Limits on sign-in codes, counted in `sign_in_code_limits`. Better Auth only
 * limits requests per IP address, so without these, requests from many
 * addresses could flood one inbox with codes or use up the account's daily
 * email quota.
 */

import { DAY_MS } from "@/lib/time";
import type { D1Queryable } from "@/server/db";

const HOUR_MS = 60 * 60 * 1000;

export const SIGN_IN_CODE_LIMITS = {
  "inbox-hour": { windowMs: HOUR_MS, max: 5 },
  "inbox-day": { windowMs: DAY_MS, max: 20 },
  "service-day": { windowMs: DAY_MS, max: 200 },
} as const;

type LimitScope = keyof typeof SIGN_IN_CODE_LIMITS;

const SERVICE_KEY = "service";

const windowStartOf = (scope: LimitScope) => {
  const { windowMs } = SIGN_IN_CODE_LIMITS[scope];
  return Math.floor(Date.now() / windowMs) * windowMs;
};

/**
 * Counts one use, returning a row only while the window has room, and, with
 * `unlessFull`, only while that scope has room for the same key too.
 */
function countUse(
  db: D1Queryable,
  scope: LimitScope,
  key: string,
  unlessFull: LimitScope = scope,
) {
  const { max } = SIGN_IN_CODE_LIMITS[scope];
  return db
    .prepare(
      `INSERT INTO sign_in_code_limits (scope, limit_key, window_start, count)
       SELECT ?, ?, ?, 1
       WHERE NOT EXISTS (
         SELECT 1 FROM sign_in_code_limits
         WHERE scope = ? AND limit_key = ? AND window_start = ? AND count >= ?
       )
       ON CONFLICT(scope, limit_key) DO UPDATE SET
         window_start = excluded.window_start,
         count = CASE
           WHEN sign_in_code_limits.window_start = excluded.window_start
             THEN sign_in_code_limits.count + 1
           ELSE 1
         END
       WHERE sign_in_code_limits.window_start != excluded.window_start
          OR sign_in_code_limits.count < ?
       RETURNING count`,
    )
    .bind(
      scope,
      key,
      windowStartOf(scope),
      unlessFull,
      key,
      windowStartOf(unlessFull),
      SIGN_IN_CODE_LIMITS[unlessFull].max,
      max,
    );
}

async function hashEmail(email: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(email.trim().toLowerCase()),
  );
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

/**
 * Whether `email` may be asked for another code. Called for every address,
 * with or without an account, so the answer says nothing about which exist.
 */
export async function reserveInboxCode(
  db: D1Queryable,
  email: string,
): Promise<boolean> {
  const key = await hashEmail(email);
  const now = Date.now();
  const [, day, hour] = await db.batch([
    // Counts from windows that have ended no longer matter.
    db
      .prepare("DELETE FROM sign_in_code_limits WHERE window_start <= ?")
      .bind(now - DAY_MS),
    // The day goes first and only counts while the hour has room, so requests
    // the hourly limit refuses can't use up the inbox's whole day.
    countUse(db, "inbox-day", key, "inbox-hour"),
    countUse(db, "inbox-hour", key),
  ]);
  return day.results.length > 0 && hour.results.length > 0;
}

/** Whether the service may send another email. Counts only real sends. */
export async function reserveServiceSend(db: D1Queryable): Promise<boolean> {
  const { results } = await countUse(db, "service-day", SERVICE_KEY).all();
  return results.length > 0;
}
