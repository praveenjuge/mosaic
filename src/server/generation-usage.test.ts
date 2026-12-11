import { DAY_MS, utcDayStart } from "@/lib/time";
import { createTestD1 } from "@/testing/d1";
import type { Database } from "bun:sqlite";
import { beforeEach, describe, expect, test } from "bun:test";
import {
  DAILY_GENERATION_LIMITS,
  dailyBudgetHeaders,
  dashboardBudget,
  dashboardBudgetStatement,
  limitReachedHeaders,
  reserveGeneration,
  secondsUntilDailyReset,
  userClientKey,
} from "./generation-usage";

let db: Awaited<ReturnType<typeof createTestD1>>["db"];
let sqlite: Database;

beforeEach(async () => {
  ({ db, sqlite } = await createTestD1());
});

async function reserveTimes(count: number, client: string) {
  const results: boolean[] = [];
  for (let i = 0; i < count; i++) {
    results.push(await reserveGeneration(db, "demo", client));
  }
  return results;
}

async function readBudget(userId: string) {
  const { results } = await dashboardBudgetStatement(db, userId).all<{
    scope: string;
    count: number;
  }>();
  return dashboardBudget(results);
}

describe("reserveGeneration", () => {
  const { client: clientLimit } = DAILY_GENERATION_LIMITS.demo;

  test("stops a client at its daily limit without spending the service's", async () => {
    const results = await reserveTimes(clientLimit + 2, "1.2.3.4");
    expect(results.filter(Boolean)).toHaveLength(clientLimit);
    expect(results.slice(-2)).toEqual([false, false]);
    expect(await reserveGeneration(db, "demo", "5.6.7.8")).toBe(true);

    const service = sqlite
      .query("SELECT count FROM generation_budgets WHERE scope = 'demo-global'")
      .get() as { count: number };
    expect(service.count).toBe(clientLimit + 1);
  });
});

describe("dashboard budget", () => {
  test("reads today's service count and the user's own screenshots", async () => {
    const limits = DAILY_GENERATION_LIMITS.production;
    await reserveGeneration(db, "production", userClientKey("user_a"));
    await reserveGeneration(db, "production", userClientKey("user_a"));
    await reserveGeneration(db, "production", userClientKey("user_b"));
    await reserveGeneration(db, "production", "1.2.3.4");

    const budget = await readBudget("user_a");
    expect(budget.service).toEqual({ used: 4, limit: limits.global });
    expect(budget.user).toEqual({ used: 2, limit: limits.client });
    expect(budget.resets_at).toBeGreaterThan(Date.now());
    expect(budget.resets_at - Date.now()).toBeLessThanOrEqual(DAY_MS);
  });

  test("counts nothing before the first screenshot of the day", async () => {
    const yesterday = utcDayStart() - DAY_MS;
    sqlite.run(
      `INSERT INTO generation_budgets (scope, budget_key, window_start, count)
       VALUES ('production-global', 'service', ?1, 7),
              ('production-client', 'user:user_a', ?1, 3)`,
      [yesterday],
    );
    const budget = await readBudget("user_a");
    expect(budget.service.used).toBe(0);
    expect(budget.user.used).toBe(0);
  });
});

describe("rate limit headers", () => {
  test("advertise each kind's daily client budget", () => {
    const { production, demo } = DAILY_GENERATION_LIMITS;
    expect(dailyBudgetHeaders("production")).toEqual({
      "RateLimit-Policy": `"daily";q=${production.client};w=86400`,
    });
    expect(dailyBudgetHeaders("demo")["RateLimit-Policy"]).toBe(
      `"daily";q=${demo.client};w=86400`,
    );
  });

  test("say no budget remains and when it resets", () => {
    const { client } = DAILY_GENERATION_LIMITS.production;
    expect(limitReachedHeaders("production", 90)).toEqual({
      "RateLimit-Policy": `"daily";q=${client};w=86400`,
      "RateLimit-Remaining": "0",
      "RateLimit-Reset": "90",
      "Retry-After": "90",
    });
  });

  test("counts down to the next UTC midnight", () => {
    expect(secondsUntilDailyReset(Date.UTC(2026, 11, 10, 23, 59, 0))).toBe(60);
    expect(secondsUntilDailyReset(Date.UTC(2026, 11, 10, 0, 0, 0))).toBe(86400);
    // Never zero, so a client that hits a limit always waits.
    expect(
      secondsUntilDailyReset(Date.UTC(2026, 11, 10, 23, 59, 59, 999)),
    ).toBe(1);
  });
});
