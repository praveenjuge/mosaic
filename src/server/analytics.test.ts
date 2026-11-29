import { resetWorkerRuntime, testEnv } from "@/testing/worker-runtime";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  setSystemTime,
  spyOn,
  test,
} from "bun:test";
import { querySiteAnalytics, recordGenerationEvent } from "./analytics";

type Query = { query: string; params: unknown[] };

let queries: Query[];
let answers: { breakdown: unknown[]; topPages: unknown[] };

beforeEach(() => {
  setSystemTime(new Date(Date.UTC(2026, 9, 19, 12)));
  queries = [];
  answers = { breakdown: [], topPages: [] };
  testEnv.OG_ANALYTICS_DATASET = "mosaic_og_generations";
  testEnv.ANALYTICS_SQL = {
    // The daily breakdown is queried first, then the top pages.
    query: async (query: Query) => {
      queries.push(query);
      return {
        data: queries.length === 1 ? answers.breakdown : answers.topPages,
      };
    },
  };
});

afterEach(() => {
  setSystemTime();
  resetWorkerRuntime();
});

describe("recordGenerationEvent", () => {
  test("stores the canonical page without its query or fragment", () => {
    const points: Array<{ blobs: string[] }> = [];
    testEnv.OG_ANALYTICS = {
      writeDataPoint: (point: never) => points.push(point),
    };
    for (const pageUrl of [
      "https://example.com/?utm_source=x",
      "https://example.com/a/?token=secret",
      "https://example.com/a#top",
      "https://example.com/p%3Fq?x=1",
    ]) {
      recordGenerationEvent({
        outcome: "cache_hit",
        hostname: "example.com",
        pageUrl,
      });
    }
    expect(points.map(({ blobs }) => blobs[2])).toEqual([
      "https://example.com",
      "https://example.com/a",
      "https://example.com/a",
      "https://example.com/p%3Fq",
    ]);
  });
});

describe("querySiteAnalytics", () => {
  test("passes hostnames as parameters, never in the SQL text", async () => {
    await querySiteAnalytics(["example.com", "www.example.org"]);
    expect(queries).toHaveLength(2);
    for (const query of queries) {
      expect(query.params).toEqual([
        "2026-10-13T00:00:00.000Z",
        "example.com",
        "www.example.org",
        "example.com",
        "www.example.org",
      ]);
      expect(query.query).not.toContain("example");
    }
  });

  test("matches long hostnames by their 96-byte index and full name", async () => {
    const long = `${"a".repeat(90)}.example.com`;
    await querySiteAnalytics([long]);
    expect(queries[0]?.params).toEqual([
      "2026-10-13T00:00:00.000Z",
      long.slice(0, 96),
      long,
    ]);
  });

  test("queries at most 100 distinct hostnames", async () => {
    const hostnames = Array.from(
      { length: 150 },
      (_, index) => `site-${index}.example.com`,
    );
    await querySiteAnalytics([hostnames[0], ...hostnames]);
    const params = new Set(queries[0]?.params.slice(1));
    expect(
      hostnames.slice(0, 100).every((hostname) => params.has(hostname)),
    ).toBe(true);
    expect(params.has(hostnames[100])).toBe(false);
  });

  test("refuses a dataset name that isn't a plain identifier", async () => {
    testEnv.OG_ANALYTICS_DATASET = 'x" UNION';
    const error = spyOn(console, "error").mockImplementation(() => {});
    expect(await querySiteAnalytics(["example.com"])).toEqual({
      available: false,
    });
    expect(queries).toHaveLength(0);
    error.mockRestore();
  });

  test("answers a week of zeros for a user without websites", async () => {
    const summary = await querySiteAnalytics([]);
    expect(queries).toHaveLength(0);
    if (!summary.available) throw new Error("expected analytics");
    expect(summary.days.map(({ day }) => day)).toEqual([
      "2026-10-13",
      "2026-10-14",
      "2026-10-15",
      "2026-10-16",
      "2026-10-17",
      "2026-10-18",
      "2026-10-19",
    ]);
    expect(summary.totals).toEqual({ cached: 0, generated: 0, fallback: 0 });
  });

  test("groups outcomes per day and per site, oldest day first", async () => {
    answers.breakdown = [
      {
        day: "2026-10-19 00:00:00",
        outcome: "cache_hit",
        hostname: "example.com",
        requests: 40,
      },
      {
        day: "2026-10-19 00:00:00",
        outcome: "stale_hit",
        hostname: "example.com",
        requests: 2,
      },
      {
        day: "2026-10-18 00:00:00",
        outcome: "generated",
        hostname: "other.com",
        requests: 3,
      },
      // The SQL API can answer large counts as strings.
      {
        day: "2026-10-17 00:00:00",
        outcome: "budget_exhausted",
        hostname: "other.com",
        requests: "1",
      },
      {
        day: "2026-10-19 00:00:00",
        outcome: "unregistered",
        hostname: "example.com",
        requests: 9,
      },
    ];
    answers.topPages = [{ page_url: "https://example.com", requests: "42" }];

    const summary = await querySiteAnalytics(["example.com", "other.com"]);

    if (!summary.available) throw new Error("expected analytics");
    expect(summary.days.at(-1)).toEqual({
      day: "2026-10-19",
      cached: 42,
      generated: 0,
      fallback: 0,
    });
    expect(summary.totals).toEqual({ cached: 42, generated: 3, fallback: 1 });
    expect(summary.sites["other.com"]).toEqual({
      cached: 0,
      generated: 3,
      fallback: 1,
    });
    expect(summary.top_pages).toEqual([
      { page_url: "https://example.com", requests: 42 },
    ]);
  });

  test("answers unavailable when the SQL API fails", async () => {
    testEnv.ANALYTICS_SQL = {
      query: async () => {
        throw new Error("down");
      },
    };
    const error = spyOn(console, "error").mockImplementation(() => {});
    expect(await querySiteAnalytics(["example.com"])).toEqual({
      available: false,
    });
    error.mockRestore();
  });
});
