import { createTestD1 } from "@/testing/d1";
import { resetWorkerRuntime, testEnv } from "@/testing/worker-runtime";
import { expect, test } from "bun:test";
import { handleUseRequest } from "./use-endpoint";

test("retries lookups on the primary when a replica reports D1 overloaded", async () => {
  resetWorkerRuntime();
  const { db, sqlite } = await createTestD1();
  const key = `global/${"b".repeat(64)}-1.jpeg`;
  sqlite.run(
    "INSERT INTO sites (user_id, url_base) VALUES ('u', 'example.com')",
  );
  sqlite.run(
    `INSERT INTO global_images
       (page_url, hostname, key, size_in_bytes, generated_at, expires_at)
     VALUES ('https://example.com', 'example.com', ?, 1, 0, ?)`,
    [key, Date.now() + 60_000],
  );
  const overloaded = {
    prepare: () => ({
      bind: () => ({
        first: async () => {
          throw new Error(
            "D1_ERROR: D1 DB is overloaded. Requests queued for too long.",
          );
        },
      }),
    }),
  };
  Object.assign(testEnv, {
    DB: { ...db, withSession: () => overloaded },
    OG_ANALYTICS: { writeDataPoint: () => {} },
  });

  const response = await handleUseRequest(
    new Request("https://mosaic.example/use?url=https://example.com"),
  );

  expect(response.status).toBe(307);
  expect(response.headers.get("Location")).toBe(
    `https://mosaic.example/i/${key}`,
  );
});
