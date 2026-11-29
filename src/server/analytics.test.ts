import { describe, expect, test } from "bun:test";
import { analyticsQueries } from "./analytics";

const since = Date.UTC(2026, 9, 13);
const dataset = "mosaic_og_generations";

describe("analyticsQueries", () => {
  test("passes hostnames as parameters, never in the SQL text", () => {
    const queries = analyticsQueries(
      dataset,
      ["example.com", "www.example.org"],
      since,
    );
    for (const query of [queries?.breakdown, queries?.topPages]) {
      expect(query?.params).toEqual([
        "2026-10-13T00:00:00.000Z",
        "example.com",
        "www.example.org",
        "example.com",
        "www.example.org",
      ]);
      expect(query?.query).not.toContain("example");
    }
  });

  test("matches long hostnames by their 96-byte index and full name", () => {
    const long = `${"a".repeat(90)}.example.com`;
    const queries = analyticsQueries(dataset, [long], since);
    expect(queries?.breakdown.params).toEqual([
      "2026-10-13T00:00:00.000Z",
      long.slice(0, 96),
      long,
    ]);
  });

  test("queries the first 100 distinct hostnames", () => {
    const hostnames = Array.from(
      { length: 150 },
      (_, index) => `site-${index}.example.com`,
    );
    const queries = analyticsQueries(
      dataset,
      [hostnames[0], ...hostnames],
      since,
    );
    // The window start, every hostname's index, then every full hostname.
    const params = queries?.breakdown.params as string[];
    expect(params.slice(101)).toEqual(hostnames.slice(0, 100));
  });

  test("refuses a dataset name that isn't a plain identifier", () => {
    expect(analyticsQueries('x" UNION', ["example.com"], since)).toBeNull();
    expect(analyticsQueries(dataset, [], since)).toBeNull();
  });
});
